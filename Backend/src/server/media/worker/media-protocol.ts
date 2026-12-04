import type { PrerenderHeroResult } from "@/server/media/hero-names";

/**
 * Messages between the API thread and the media worker. Binary data crosses as Uint8Array
 * (structured clone turns a Buffer into a plain Uint8Array).
 */
export type MediaTaskMap = {
  "still-cutout": {
    input: { image: Uint8Array };
    output: { image: Uint8Array; width: number; height: number; cut: boolean };
  };
  "hero-prerender": {
    input: { inputPath: string; outputDir: string; basename: string; posterDir?: string };
    output: PrerenderHeroResult;
  };
  "video-transcode": {
    input: { inputPath: string; outputMp4Path: string; posterPath: string };
    output: { done: true };
  };
};

export type MediaTaskName = keyof MediaTaskMap;

/**
 * Upper bound per job, enforced by the parent (the worker is terminated and replaced). The
 * hero render has its own 150 s cutout + 60 s fallback budget inside; this stays above it and
 * below the BFF's 220 s upload deadline.
 */
export const MEDIA_TASK_TIMEOUT_MS: Readonly<Record<MediaTaskName, number>> = {
  "still-cutout": 60_000,
  "hero-prerender": 215_000,
  "video-transcode": 180_000,
};

export type WorkerRequest = {
  [K in MediaTaskName]: { readonly id: number; readonly task: K; readonly input: MediaTaskMap[K]["input"] };
}[MediaTaskName];

export type SerializedError = {
  readonly name: string;
  readonly message: string;
  readonly statusCode?: number;
  readonly code?: string;
};

export type WorkerResponse =
  | { readonly id: number; readonly ok: true; readonly output: MediaTaskMap[MediaTaskName]["output"] }
  | { readonly id: number; readonly ok: false; readonly error: SerializedError };
