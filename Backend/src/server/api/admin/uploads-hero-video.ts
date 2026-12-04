import { access, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { z } from "zod";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { uploadDirectory } from "@/server/http/serve-upload";
import { decodeBase64Payload } from "@/server/media/image-input";
import { HeroVideoError } from "@/server/media/prerender-hero";
import { runMediaTask } from "@/server/media/worker/media-jobs";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { uploadStamp } from "@/server/services/upload/upload-files";

export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/uploads/hero-video",
};

const VIDEO_MIME = new Map([
  ["video/mp4", "mp4"],
  ["video/webm", "webm"],
  ["video/quicktime", "mov"],
  ["video/x-quicktime", "mov"],
]);

const bodySchema = z.union([
  z.object({ mimeType: z.string().min(1).max(100), data: z.string().min(1) }),
  z.object({ url: z.string().min(1).max(300) }),
]);

/** The unverified clip is staged outside the public upload directory. */
async function stageRawVideo(input: { mimeType: string; data: string }): Promise<string> {
  const ext = VIDEO_MIME.get(input.mimeType);
  if (!ext) {
    throw AppError.validation([{ field: "mimeType", message: "Expected a video mime type" }]);
  }
  const buffer = decodeBase64Payload(input.data, getEnv().UPLOAD_MAX_FILE_SIZE);
  const target = path.join(os.tmpdir(), `rbeauty-hero-src-${uploadStamp()}.${ext}`);
  await writeFile(target, buffer, { flag: "wx" });
  return target;
}

async function existingUpload(url: string): Promise<string> {
  const name = path.basename(url);
  if (!url.startsWith("/uploads/") || name !== url.slice("/uploads/".length).replace(/\\/g, "/")) {
    throw AppError.validation([{ field: "url", message: "Expected an /uploads/... path" }]);
  }
  const inputPath = path.join(uploadDirectory(), name);
  try {
    await access(inputPath);
  } catch {
    throw AppError.notFound("Upload file not found");
  }
  return inputPath;
}

function toHttpError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof HeroVideoError) {
    return AppError.unprocessable(error.message);
  }
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return AppError.unprocessable("Processing took too long. Try a shorter clip (under 8 seconds).");
  }
  const message = error instanceof Error ? error.message : "";
  if (message.length > 0) {
    return AppError.unprocessable(message.length < 180 ? message : `${message.slice(0, 160)}…`);
  }
  return AppError.unprocessable("Hero video processing failed. Try a shorter clip on a plain beige/white backdrop.");
}

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  const body = parseSchema(bodySchema, ctx.body);
  const staged = "url" in body ? null : await stageRawVideo(body);
  const inputPath = staged ?? (await existingUpload("url" in body ? body.url : ""));
  try {
    const result = await runMediaTask("hero-prerender", {
      inputPath,
      outputDir: uploadDirectory(),
      basename: uploadStamp("hero-"),
    });
    return { src: result.src, mobileSrc: result.mobileSrc, posterSrc: result.posterSrc };
  } catch (error) {
    throw toHttpError(error);
  } finally {
    if (staged) {
      await rm(staged, { force: true });
    }
  }
}
