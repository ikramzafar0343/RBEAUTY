import { unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { CUSTOM_LOGO_MAX_FILE_BYTES } from "@/server/http/upload-limits";
import {
  configureSharp,
  decodeBase64Payload,
  type RasterFormat,
  rasterFormatForMime,
  reencodeToWebp,
  verifyImage,
} from "@/server/media/image-input";
import { runMediaTask } from "@/server/media/worker/media-jobs";
import { storeUpload, uploadPath, uploadStamp } from "@/server/services/upload/upload-files";
import { ERROR_CODES } from "@/types/api";

const ADMIN_IMAGE_FORMATS: readonly RasterFormat[] = ["png", "jpeg", "webp", "avif"];
const LOGO_FORMATS: readonly RasterFormat[] = ["png", "jpeg", "webp"];
const VIDEO_EXTENSION = new Map([
  ["video/mp4", "mp4"],
  ["video/webm", "webm"],
  ["video/quicktime", "mov"],
  ["video/x-quicktime", "mov"],
]);
/** Full-bleed CMS photos (raw uploads) are stored at most this wide/tall. */
const RAW_IMAGE_MAX_EDGE = 2560;
const LOGO_MAX_EDGE = 1024;
/** Concurrent logo re-encodes on the API thread pool (libvips work, not event-loop work). */
const LOGO_CONCURRENCY = 2;

// The API thread only verifies/re-encodes; keep libvips from taking every libuv thread.
configureSharp(1);

let logoInFlight = 0;

export type StoredMedia = { url: string; posterUrl?: string; cutout?: boolean };

function unsupported(): AppError {
  return new AppError("Unsupported file type", 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
}

export class UploadService {
  /**
   * Admin image/video upload. Images are content-verified by decoding, then either cut out
   * (studio plate removal, in the media worker) or re-encoded to WebP when `raw`.
   * Videos are transcoded to H.264 + WebP poster in the media worker.
   */
  async saveAdminMedia(input: { mimeType: string; data: string; raw?: boolean }): Promise<StoredMedia> {
    const maxBytes = getEnv().UPLOAD_MAX_FILE_SIZE;
    const format = rasterFormatForMime(input.mimeType);
    if (format) {
      const buffer = decodeBase64Payload(input.data, maxBytes);
      await verifyImage(buffer, format, ADMIN_IMAGE_FORMATS);
      if (input.raw) {
        const encoded = await reencodeToWebp(buffer, RAW_IMAGE_MAX_EDGE);
        return { url: await storeUpload(`${uploadStamp()}.webp`, encoded.buffer), cutout: false };
      }
      const cut = await runMediaTask("still-cutout", { image: buffer });
      const url = await storeUpload(`${uploadStamp()}.png`, cut.image);
      logger.info({ url, width: cut.width, height: cut.height, cut: cut.cut }, "Admin image upload processed");
      return { url, cutout: cut.cut };
    }
    const videoExt = VIDEO_EXTENSION.get(input.mimeType);
    if (!videoExt) {
      throw unsupported();
    }
    return this.saveVideo(decodeBase64Payload(input.data, maxBytes), videoExt);
  }

  private async saveVideo(buffer: Buffer, ext: string): Promise<StoredMedia> {
    const stamp = uploadStamp();
    // The unverified source never lands in the public upload directory.
    const sourcePath = path.join(os.tmpdir(), `rbeauty-upload-${stamp}.${ext}`);
    const outName = `${stamp}.mp4`;
    const posterName = `${stamp}-poster.webp`;
    const outputMp4Path = await uploadPath(outName);
    const posterPath = await uploadPath(posterName);
    await writeFile(sourcePath, buffer, { flag: "wx" });
    try {
      await runMediaTask("video-transcode", { inputPath: sourcePath, outputMp4Path, posterPath });
      return { url: `/uploads/${outName}`, posterUrl: `/uploads/${posterName}` };
    } catch (error) {
      await Promise.all([unlink(outputMp4Path), unlink(posterPath)].map((removal) => removal.catch(() => undefined)));
      if (error instanceof AppError) {
        throw error;
      }
      throw AppError.unprocessable(`Video transcode failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await unlink(sourcePath);
    }
  }

  /**
   * Shopper logo for a custom order (anonymous, rate limited). No cutout: the bytes are
   * decoded (proving they are a PNG/JPEG/WebP within the pixel caps) and re-encoded to WebP.
   */
  async saveCustomLogo(input: { mimeType: string; data: string }): Promise<{ url: string }> {
    const format = rasterFormatForMime(input.mimeType);
    if (!format || !LOGO_FORMATS.includes(format)) {
      throw new AppError("Use a PNG, JPG, or WebP image.", 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
    }
    const buffer = decodeBase64Payload(input.data, CUSTOM_LOGO_MAX_FILE_BYTES);
    if (logoInFlight >= LOGO_CONCURRENCY) {
      throw new AppError("Upload service is busy. Try again shortly.", 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 5);
    }
    logoInFlight += 1;
    try {
      await verifyImage(buffer, format, LOGO_FORMATS);
      const encoded = await reencodeToWebp(buffer, LOGO_MAX_EDGE);
      return { url: await storeUpload(`${uploadStamp("logo-")}.webp`, encoded.buffer) };
    } finally {
      logoInFlight -= 1;
    }
  }
}

export const uploadService = new UploadService();
