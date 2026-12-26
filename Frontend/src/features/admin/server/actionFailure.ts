import "server-only";

import { type ActionFailure, type ActionFailureKind, SESSION_EXPIRED_MESSAGE } from "@/features/admin/model/actionResult";
import { AppError } from "@/lib/app-error";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { ERROR_CODES, type ErrorCode } from "@/types/api";

const KIND_BY_CODE: Partial<Record<ErrorCode, ActionFailureKind>> = {
  [ERROR_CODES.VALIDATION_FAILED]: "validation",
  [ERROR_CODES.UNPROCESSABLE]: "validation",
  [ERROR_CODES.PAYLOAD_TOO_LARGE]: "validation",
  [ERROR_CODES.VERSION_CONFLICT]: "conflict",
  [ERROR_CODES.CONFLICT]: "conflict",
  [ERROR_CODES.INVALID_STATE_TRANSITION]: "conflict",
  [ERROR_CODES.UNAUTHORIZED]: "permission",
  [ERROR_CODES.NOT_FOUND]: "notFound",
  [ERROR_CODES.RATE_LIMITED]: "rateLimited",
  [ERROR_CODES.UPSTREAM_TIMEOUT]: "unanswered",
  [ERROR_CODES.UPSTREAM_INVALID]: "unanswered",
  [ERROR_CODES.INTERNAL]: "unanswered",
};

export function sessionExpired(): ActionFailure {
  return { ok: false, error: SESSION_EXPIRED_MESSAGE, kind: "sessionExpired" };
}

/**
 * Turn a caught error into a typed admin action failure. Message text comes from the shared
 * `toUserErrorMessage` (re-throws redirects, logs unknown errors once with a reference).
 */
export function toActionFailure(error: unknown, operation: string): ActionFailure {
  if (error instanceof AppError && error.code === ERROR_CODES.UNAUTHENTICATED) {
    return sessionExpired();
  }
  const message = toUserErrorMessage(error, operation);
  if (!(error instanceof AppError)) {
    return { ok: false, error: message, kind: "unavailable" };
  }
  const fields =
    error.fields.length > 0 ? Object.fromEntries(error.fields.map((item) => [item.field, item.message])) : undefined;
  return { ok: false, error: message, kind: KIND_BY_CODE[error.code] ?? "unavailable", fields };
}
