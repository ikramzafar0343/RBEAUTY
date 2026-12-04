import type { Pool } from "pg";
import client from "prom-client";

/**
 * Prometheus metrics for the API process (rules §24). Labels are bounded: `route` is the
 * registered route template (never the raw URL), `code` an application error code.
 */
export const metricsRegistry = new client.Registry();
metricsRegistry.setDefaultLabels({ service: "rbeauty-api" });

// Process CPU/memory/GC plus event-loop lag (nodejs_eventloop_lag_* and the p50/p90/p99 gauges).
client.collectDefaultMetrics({ register: metricsRegistry, eventLoopMonitoringPrecision: 10 });

const httpRequests = new client.Counter({
  name: "rbeauty_http_requests_total",
  help: "HTTP requests by method, route template and status",
  labelNames: ["method", "route", "status"] as const,
  registers: [metricsRegistry],
});

const httpDuration = new client.Histogram({
  name: "rbeauty_http_request_duration_seconds",
  help: "HTTP request latency by method, route template and status",
  labelNames: ["method", "route", "status"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
  registers: [metricsRegistry],
});

const checkoutFailures = new client.Counter({
  name: "rbeauty_checkout_failures_total",
  help: "Checkout failures. stage=request: POST /orders answered with an error; other stages are reported by the order domain",
  labelNames: ["stage", "code"] as const,
  registers: [metricsRegistry],
});

const rateLimited = new client.Counter({
  name: "rbeauty_rate_limited_total",
  help: "Requests rejected by a rate-limit policy",
  labelNames: ["policy"] as const,
  registers: [metricsRegistry],
});

const mediaJobs = new client.Counter({
  name: "rbeauty_media_jobs_total",
  help: "Media worker jobs by task and outcome",
  labelNames: ["task", "outcome"] as const,
  registers: [metricsRegistry],
});

const mediaJobDuration = new client.Histogram({
  name: "rbeauty_media_job_duration_seconds",
  help: "Media worker job run time (excluding queue wait)",
  labelNames: ["task"] as const,
  buckets: [0.1, 0.5, 1, 2.5, 5, 10, 30, 60, 120, 240],
  registers: [metricsRegistry],
});

const mediaQueueDepth = new client.Gauge({
  name: "rbeauty_media_queue_depth",
  help: "Media jobs waiting for the worker",
  registers: [metricsRegistry],
});

export function observeHttpRequest(input: { method: string; route: string; status: number; seconds: number }): void {
  const labels = { method: input.method, route: input.route, status: String(input.status) };
  httpRequests.inc(labels);
  httpDuration.observe(labels, input.seconds);
}

export type CheckoutFailureStage = "request" | "notification" | "outbox";

/**
 * Count a checkout failure. The HTTP layer already records `stage: "request"` for every
 * failed POST /orders; domain code calls this for failures that do not surface as the
 * request's response (e.g. a notification/outbox step).
 */
export function recordCheckoutFailure(stage: CheckoutFailureStage, code: string): void {
  checkoutFailures.inc({ stage, code });
}

export function recordRateLimited(policy: string): void {
  rateLimited.inc({ policy });
}

export function recordMediaJob(task: string, outcome: "ok" | "error" | "timeout" | "rejected", seconds?: number): void {
  mediaJobs.inc({ task, outcome });
  if (seconds !== undefined) {
    mediaJobDuration.observe({ task }, seconds);
  }
}

export function setMediaQueueDepth(depth: number): void {
  mediaQueueDepth.set(depth);
}

/** Pool saturation gauges, sampled on every scrape. */
export function registerPoolMetrics(pool: Pool): void {
  const gauge = (name: string, help: string, read: () => number) =>
    new client.Gauge({
      name,
      help,
      registers: [metricsRegistry],
      collect() {
        this.set(read());
      },
    });
  gauge("rbeauty_db_pool_total_connections", "Open connections in the pg pool", () => pool.totalCount);
  gauge("rbeauty_db_pool_idle_connections", "Idle connections in the pg pool", () => pool.idleCount);
  gauge("rbeauty_db_pool_waiting_clients", "Callers waiting for a pg connection", () => pool.waitingCount);
}

export async function renderMetrics(): Promise<{ contentType: string; body: string }> {
  return { contentType: metricsRegistry.contentType, body: await metricsRegistry.metrics() };
}
