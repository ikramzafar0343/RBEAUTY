import "server-only";

import { AppError } from "@/lib/app-error";
import { reportError } from "@/lib/errors/action-error";
import { genericErrorMessage, knownErrorMessage } from "@/lib/errors/user-message";
import { getSiteUrl } from "@/lib/site-url";

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...BASE_HEADERS, ...headers } });
}

/** CSV download for signed-in staff (never cached). */
export function csvResponse(csv: string, fileName: string): Response {
  return new Response(csv, {
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}

/** `{ error }` JSON with a deliberate status: known AppErrors keep their 4xx, everything else is logged → 502/500. */
export function errorResponse(error: unknown, operation: string): Response {
  const known = knownErrorMessage(error);
  if (known !== null && error instanceof AppError) {
    const retry = error.retryAfterSeconds === undefined ? {} : { "Retry-After": String(error.retryAfterSeconds) };
    return jsonResponse({ error: known }, error.statusCode >= 400 ? error.statusCode : 400, retry);
  }
  const reference = reportError(error, operation);
  const status = error instanceof AppError && error.statusCode >= 500 ? error.statusCode : 500;
  return jsonResponse({ error: genericErrorMessage(reference.slice(0, 8)) }, status);
}

/**
 * CSRF guard for cookie-authenticated Route Handler mutations (Server Actions have their own).
 * The browser's `Origin` must be this site; `Sec-Fetch-Site` must not be cross-site.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    return false;
  }
  return origin !== null && origin === getSiteUrl().origin;
}
