import type { Instrumentation } from "next";

/**
 * Server error reporting: one structured, redacted JSON line per uncaught render / route /
 * action / proxy error. `digest` matches the reference shown by `error.tsx`, so a user's
 * reported reference leads straight to this log entry. Request headers are not logged.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { log } = await import("@/lib/logger");
    const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
    log("error", "request_error", {
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      routePath: context.routePath,
      routeType: context.routeType,
      err: error,
    });
  }
};
