export const ERROR_CODES = {
  VALIDATION_FAILED: "VALIDATION_FAILED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  UNAUTHORIZED: "UNAUTHORIZED",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  UNPROCESSABLE: "UNPROCESSABLE",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  RATE_LIMITED: "RATE_LIMITED",
  EXPIRED: "EXPIRED",
  REPLAY: "REPLAY",
  /** Stripe refused or did not answer; the message is written for the admin. */
  PAYMENT_PROVIDER: "PAYMENT_PROVIDER",
  INTERNAL: "INTERNAL",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  IDEMPOTENCY_KEY_REUSED: "IDEMPOTENCY_KEY_REUSED",
  IDEMPOTENCY_IN_PROGRESS: "IDEMPOTENCY_IN_PROGRESS",
  VERSION_CONFLICT: "VERSION_CONFLICT",
  OUT_OF_STOCK: "OUT_OF_STOCK",
  PRICE_CHANGED: "PRICE_CHANGED",
  INVALID_STATE_TRANSITION: "INVALID_STATE_TRANSITION",
  CHALLENGE_LOCKED: "CHALLENGE_LOCKED",
  ADMIN_LOGIN_REQUIRED: "ADMIN_LOGIN_REQUIRED",
  UNSUPPORTED_MEDIA_TYPE: "UNSUPPORTED_MEDIA_TYPE",
  METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export type FieldError = {
  readonly field: string;
  readonly message: string;
};

export type ApiErrorBody = {
  readonly error: {
    readonly code: ErrorCode;
    readonly message: string;
    readonly fields?: readonly FieldError[];
  };
};

export type ApiSuccessBody<T> = {
  readonly data: T;
};

export type Pagination = {
  readonly page: number;
  readonly limit: number;
  /** null for keyset (cursor) pages, which skip the exact COUNT(*). */
  readonly total: number | null;
  readonly totalPages: number | null;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
  readonly nextCursor: string | null;
};
