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
  IDEMPOTENCY_KEY_REUSED: "IDEMPOTENCY_KEY_REUSED",
  IDEMPOTENCY_IN_PROGRESS: "IDEMPOTENCY_IN_PROGRESS",
  /** 409: the order already moved on (e.g. another admin changed it). */
  INVALID_STATE_TRANSITION: "INVALID_STATE_TRANSITION",
  VERSION_CONFLICT: "VERSION_CONFLICT",
  OUT_OF_STOCK: "OUT_OF_STOCK",
  PRICE_CHANGED: "PRICE_CHANGED",
  CHALLENGE_LOCKED: "CHALLENGE_LOCKED",
  ADMIN_LOGIN_REQUIRED: "ADMIN_LOGIN_REQUIRED",
  /** 503: a required resource (e.g. the storefront row) is missing or a dependency is down. */
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  /** Frontend-only: the upstream API did not answer within the deadline. */
  UPSTREAM_TIMEOUT: "UPSTREAM_TIMEOUT",
  /** Frontend-only: the upstream API was unreachable or answered with an invalid payload. */
  UPSTREAM_INVALID: "UPSTREAM_INVALID",
  /** Stripe refused or did not answer; the message is written for the admin. */
  PAYMENT_PROVIDER: "PAYMENT_PROVIDER",
  INTERNAL: "INTERNAL",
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
  /** Exact for page-number requests; null for keyset (cursor) requests. */
  readonly total: number | null;
  readonly totalPages: number | null;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
  readonly nextCursor: string | null;
};
