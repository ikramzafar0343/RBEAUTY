import "server-only";

import { randomUUID } from "node:crypto";

import { unstable_rethrow } from "next/navigation";

import { AppError } from "@/lib/app-error";
import { genericErrorMessage, knownErrorMessage } from "@/lib/errors/user-message";
import { log } from "@/lib/logger";

/** Log an error once with a correlation id (the backend `requestId` when known); returns that id. */
export function reportError(error: unknown, operation: string): string {
  const reference = (error instanceof AppError && error.requestId) || randomUUID();
  log("error", "operation_failed", { operation, correlationId: reference, err: error });
  return reference;
}

/**
 * The one place a Server Action / Route Handler turns a caught error into user text.
 * - Next.js control flow (redirect, notFound) is re-thrown untouched.
 * - Known `AppError` codes map to safe, actionable text.
 * - Anything else is logged with a correlation id and answered generically with a short reference.
 */
export function toUserErrorMessage(error: unknown, operation: string): string {
  unstable_rethrow(error);
  const known = knownErrorMessage(error);
  if (known !== null) {
    return known;
  }
  return genericErrorMessage(reportError(error, operation).slice(0, 8));
}
