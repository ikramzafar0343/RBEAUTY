/**
 * Media worker thread entry. Runs every CPU-heavy media job (pixel loops, ONNX background
 * removal, ffmpeg orchestration) away from the API event loop. The parent sends one job at a
 * time (see media-jobs.ts); an uncaught failure here terminates only this thread.
 */
import { parentPort } from "node:worker_threads";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { configureSharp } from "@/server/media/image-input";
import { prerenderHeroVideo } from "@/server/media/prerender-hero";
import { cutoutStillImage } from "@/server/media/still-cutout";
import { transcodeUploadVideo } from "@/server/media/transcode-video";
import {
  MEDIA_TASK_TIMEOUT_MS,
  type MediaTaskMap,
  type MediaTaskName,
  type SerializedError,
  type WorkerRequest,
  type WorkerResponse,
} from "@/server/media/worker/media-protocol";

const port = parentPort;
if (!port) {
  throw new Error("media-worker must run inside a worker thread");
}

configureSharp(2);

async function execute(request: WorkerRequest): Promise<MediaTaskMap[MediaTaskName]["output"]> {
  switch (request.task) {
    case "still-cutout": {
      const result = await cutoutStillImage(Buffer.from(request.input.image), { maxPixels: getEnv().IMAGE_MAX_PIXELS });
      return { image: result.buffer, width: result.width, height: result.height, cut: result.cut };
    }
    case "hero-prerender":
      return prerenderHeroVideo(request.input);
    case "video-transcode":
      // Abort ffmpeg just before the parent's deadline so no orphaned encoder outlives the job.
      await transcodeUploadVideo(request.input.inputPath, request.input.outputMp4Path, request.input.posterPath, {
        signal: AbortSignal.timeout(MEDIA_TASK_TIMEOUT_MS["video-transcode"] - 5_000),
        maxPixels: getEnv().IMAGE_MAX_PIXELS,
      });
      return { done: true };
  }
}

function serializeError(error: unknown): SerializedError {
  if (error instanceof AppError) {
    return { name: error.name, message: error.message, statusCode: error.statusCode, code: error.code };
  }
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { name: "Error", message: String(error) };
}

port.on("message", (request: WorkerRequest) => {
  execute(request).then(
    (output) => port.postMessage({ id: request.id, ok: true, output } satisfies WorkerResponse),
    (error: unknown) => port.postMessage({ id: request.id, ok: false, error: serializeError(error) } satisfies WorkerResponse),
  );
});
