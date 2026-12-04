import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";

import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { HeroVideoError } from "@/server/media/hero-names";
import {
  MEDIA_TASK_TIMEOUT_MS,
  type MediaTaskMap,
  type MediaTaskName,
  type SerializedError,
  type WorkerRequest,
  type WorkerResponse,
} from "@/server/media/worker/media-protocol";
import { recordMediaJob, setMediaQueueDepth } from "@/server/observability/metrics";
import { ERROR_CODES, type ErrorCode } from "@/types/api";

/**
 * One media worker thread, one job at a time (rules §6: bounded worker pool, never a thread
 * per request). Jobs queue FIFO up to QUEUE_LIMIT; beyond that callers get 503 immediately.
 * A job over its deadline terminates the worker (a fresh one starts for the next job).
 */
const QUEUE_LIMIT = 4;
/** Worker JS heap cap; image/video buffers live outside the V8 heap. */
const WORKER_HEAP_MB = 768;

type Job = {
  readonly request: WorkerRequest;
  readonly resolve: (output: unknown) => void;
  readonly reject: (error: Error) => void;
};

const here = fileURLToPath(import.meta.url);
// Same extension as this module: .ts under tsx (dev/tests), .js in the compiled build.
const workerUrl = new URL(`./media-worker${path.extname(here)}`, import.meta.url);

let worker: Worker | null = null;
let active: { job: Job; timer: NodeJS.Timeout; startedAt: number; worker: Worker } | null = null;
const queue: Job[] = [];
let nextId = 1;

function busy(message: string): AppError {
  return new AppError(message, 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 30);
}

function deserializeError(error: SerializedError): Error {
  if (error.name === "HeroVideoError") {
    return new HeroVideoError(error.message);
  }
  if (error.statusCode !== undefined && error.code !== undefined) {
    return new AppError(error.message, error.statusCode, error.code as ErrorCode);
  }
  const rebuilt = new Error(error.message);
  rebuilt.name = error.name;
  return rebuilt;
}

function finishActive(outcome: "ok" | "error" | "timeout"): Job | null {
  if (!active) {
    return null;
  }
  const { job, timer, startedAt } = active;
  clearTimeout(timer);
  active = null;
  recordMediaJob(job.request.task, outcome, (Date.now() - startedAt) / 1000);
  return job;
}

function createWorker(): Worker {
  const resourceLimits = { maxOldGenerationSizeMb: WORKER_HEAP_MB };
  if (path.extname(here) !== ".ts") {
    return new Worker(workerUrl, { resourceLimits });
  }
  // Under tsx (dev/tests) the inherited --import hooks do not apply tsconfig `paths` inside
  // worker threads, so the worker registers tsx itself before loading the entry module.
  const tsxApi = import.meta.resolve("tsx/esm/api");
  const tsconfig = fileURLToPath(new URL("../../../../tsconfig.json", import.meta.url));
  const bootstrap = `import(${JSON.stringify(tsxApi)}).then(({ register }) => { register({ tsconfig: ${JSON.stringify(tsconfig)} }); return import(${JSON.stringify(workerUrl.href)}); });`;
  return new Worker(bootstrap, { eval: true, execArgv: [], resourceLimits });
}

function spawnWorker(): Worker {
  const created = createWorker();
  created.unref();
  created.on("message", (response: WorkerResponse) => {
    if (active?.worker !== created || active.job.request.id !== response.id) {
      return;
    }
    const job = finishActive(response.ok ? "ok" : "error");
    if (response.ok) {
      job?.resolve(response.output);
    } else {
      job?.reject(deserializeError(response.error));
    }
    pump();
  });
  created.on("error", (error) => {
    logger.error({ err: error.message }, "Media worker crashed");
  });
  created.on("exit", (code) => {
    if (worker === created) {
      worker = null;
    }
    const job = active?.worker === created ? finishActive("error") : null;
    if (job) {
      job.reject(new Error(`Media worker exited (code ${code}) while processing ${job.request.task}`));
    }
    pump();
  });
  return created;
}

function pump(): void {
  setMediaQueueDepth(queue.length);
  if (active) {
    return;
  }
  const job = queue.shift();
  if (!job) {
    return;
  }
  setMediaQueueDepth(queue.length);
  worker ??= spawnWorker();
  const current = worker;
  const timeoutMs = MEDIA_TASK_TIMEOUT_MS[job.request.task];
  const timer = setTimeout(() => {
    const timedOut = finishActive("timeout");
    logger.error({ task: job.request.task, timeoutMs }, "Media job timed out; restarting media worker");
    timedOut?.reject(busy("Media processing took too long. Try a smaller file."));
    worker = null;
    void current.terminate().finally(pump);
  }, timeoutMs);
  timer.unref();
  active = { job, timer, startedAt: Date.now(), worker: current };
  current.postMessage(job.request);
}

export function runMediaTask<K extends MediaTaskName>(task: K, input: MediaTaskMap[K]["input"]): Promise<MediaTaskMap[K]["output"]> {
  if (queue.length >= QUEUE_LIMIT) {
    recordMediaJob(task, "rejected");
    return Promise.reject(busy("Media processing is busy. Try again shortly."));
  }
  return new Promise((resolve, reject) => {
    const request = { id: nextId++, task, input } as WorkerRequest;
    queue.push({ request, resolve: resolve as (output: unknown) => void, reject });
    pump();
  });
}

/** Shutdown: reject queued work and stop the thread. */
export async function stopMediaWorker(): Promise<void> {
  for (const job of queue.splice(0)) {
    job.reject(busy("Server is shutting down"));
  }
  const current = worker;
  worker = null;
  if (current) {
    await current.terminate();
  }
}
