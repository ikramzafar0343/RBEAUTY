import sharp, { type Metadata, type Sharp } from "sharp";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { ERROR_CODES } from "@/types/api";

/**
 * Bounded image decoding (audit #1 / contract #8). Every untrusted image goes through
 * `verifyImage` (header parse + format/dimension checks) and is then fully decoded and
 * re-encoded; libvips refuses inputs above IMAGE_MAX_PIXELS, so a decompression bomb fails
 * fast instead of allocating gigabytes.
 */
export type RasterFormat = "png" | "jpeg" | "webp" | "avif";

const MIME_FORMAT: Record<string, RasterFormat> = {
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/webp": "webp",
  "image/avif": "avif",
};

let configured = false;

/** Process/thread-wide libvips limits. Idempotent; call before the first sharp pipeline. */
export function configureSharp(threads: number): void {
  if (configured) {
    return;
  }
  configured = true;
  sharp.concurrency(threads);
  sharp.cache({ memory: 64, files: 0, items: 32 });
}

export function rasterFormatForMime(mimeType: string): RasterFormat | undefined {
  return MIME_FORMAT[mimeType];
}

/** sharp instance with the decode ceiling applied; use for every untrusted input. */
export function boundedSharp(input: Buffer): Sharp {
  return sharp(input, { limitInputPixels: getEnv().IMAGE_MAX_PIXELS, failOn: "error", animated: false });
}

export type VerifiedImage = { readonly format: RasterFormat; readonly width: number; readonly height: number };

function invalidImage(message: string): AppError {
  return AppError.validation([{ field: "data", message }]);
}

/** Parse the header and enforce type, declared-format match and dimension caps. */
export async function verifyImage(input: Buffer, declared: RasterFormat, allowed: readonly RasterFormat[]): Promise<VerifiedImage> {
  const env = getEnv();
  let meta: Metadata;
  try {
    // Header parse only (no pixel allocation), so oversized images get a precise message below;
    // the decode itself always goes through boundedSharp.
    meta = await sharp(input, { limitInputPixels: false, failOn: "error", animated: false }).metadata();
  } catch {
    throw invalidImage("The file is not a readable image");
  }
  const format = meta.format === "heif" && meta.compression === "av1" ? "avif" : meta.format;
  if (!format || !(allowed as readonly string[]).includes(format)) {
    throw new AppError("Unsupported image type (SVG and other formats are not accepted)", 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
  }
  if (format !== declared) {
    throw invalidImage("The file content does not match its declared type");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width < 1 || height < 1) {
    throw invalidImage("The image has no dimensions");
  }
  if (width > env.IMAGE_MAX_DIMENSION || height > env.IMAGE_MAX_DIMENSION || width * height > env.IMAGE_MAX_PIXELS) {
    throw invalidImage(`Image too large (max ${env.IMAGE_MAX_DIMENSION}px per side)`);
  }
  return { format, width, height };
}

/** Full decode + re-encode to WebP, downscaled to `maxEdge`. Strips metadata (EXIF/GPS). */
export async function reencodeToWebp(input: Buffer, maxEdge: number): Promise<{ buffer: Buffer; width: number; height: number }> {
  try {
    const { data, info } = await boundedSharp(input)
      .rotate()
      .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 100, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return { buffer: data, width: info.width, height: info.height };
  } catch {
    throw invalidImage("The image could not be decoded");
  }
}

const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

/** Strict base64 → bytes (Buffer.from silently drops invalid characters). */
export function decodeBase64Payload(data: string, maxBytes: number): Buffer {
  const compact = data.replace(/\s+/g, "");
  if (compact.length === 0 || compact.length % 4 !== 0 || !BASE64_PATTERN.test(compact)) {
    throw AppError.validation([{ field: "data", message: "Invalid file payload" }]);
  }
  if ((compact.length / 4) * 3 > maxBytes + 2) {
    throw AppError.payloadTooLarge();
  }
  const buffer = Buffer.from(compact, "base64");
  if (buffer.length > maxBytes) {
    throw AppError.payloadTooLarge();
  }
  return buffer;
}
