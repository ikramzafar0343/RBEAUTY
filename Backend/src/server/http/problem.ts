import { STATUS_CODES } from "node:http";

import { AppError } from "@/lib/app-error";
import { ERROR_CODES, type ErrorCode, type FieldError } from "@/types/api";

export const PROBLEM_CONTENT_TYPE = "application/problem+json; charset=utf-8";

/**
 * RFC 9457 problem details. `error` keeps the pre-RFC envelope the Next BFF already reads
 * (`error.code`, `error.message`, `error.fields`) so both shapes work during the migration.
 */
export type ProblemDocument = {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly code: ErrorCode;
  readonly requestId: string;
  readonly instance?: string;
  readonly errors?: readonly FieldError[];
  readonly error: {
    readonly code: ErrorCode;
    readonly message: string;
    readonly fields?: readonly FieldError[];
  };
};

export type Problem = {
  readonly status: number;
  readonly body: ProblemDocument;
  readonly headers: Record<string, string>;
};

function problemType(code: ErrorCode): string {
  return `urn:problem-type:rbeauty:${code.toLowerCase().replace(/_/g, "-")}`;
}

/** Map any thrown value to a problem; unknown errors never leak their message. */
export function toProblem(error: unknown, requestId: string, instance?: string): Problem {
  const known = error instanceof AppError;
  const status = known ? error.statusCode : 500;
  const code = known ? error.code : ERROR_CODES.INTERNAL;
  const detail = known ? error.message : "Internal server error";
  const fields = known && error.fields.length > 0 ? error.fields : undefined;
  const headers: Record<string, string> = {};
  if (known && (status === 429 || status === 503) && error.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(error.retryAfterSeconds);
  }
  return {
    status,
    headers,
    body: {
      type: problemType(code),
      title: STATUS_CODES[status] ?? "Error",
      status,
      detail,
      code,
      requestId,
      ...(instance ? { instance } : {}),
      ...(fields ? { errors: fields } : {}),
      error: { code, message: detail, ...(fields ? { fields } : {}) },
    },
  };
}
