import { AppError } from "@/lib/app-error";
import { ERROR_CODES, type ErrorCode } from "@/types/api";

/** Shown for anything that is not a known, user-actionable `AppError`. */
export const GENERIC_ERROR_MESSAGE = "Something went wrong on our side. Please try again in a moment.";

type MessageRule = (error: AppError) => string;

/**
 * Codes whose meaning a shopper or admin can act on. Everything else (INTERNAL,
 * UPSTREAM_*, REPLAY, unknown errors) is logged and answered with the generic message.
 * CONFLICT / UNPROCESSABLE carry messages the backend writes for end users
 * (e.g. "Only 2 left", "Promo code has expired"); PAYMENT_PROVIDER carries what Stripe answered.
 */
const USER_MESSAGES: Partial<Record<ErrorCode, MessageRule>> = {
  [ERROR_CODES.VALIDATION_FAILED]: (error) => error.fields[0]?.message ?? "Please check your details and try again.",
  [ERROR_CODES.UNAUTHENTICATED]: () => "Your session has ended. Please sign in again.",
  [ERROR_CODES.UNAUTHORIZED]: () => "You do not have permission to do that.",
  [ERROR_CODES.NOT_FOUND]: () => "We could not find what you were looking for.",
  [ERROR_CODES.CONFLICT]: (error) => error.message,
  [ERROR_CODES.UNPROCESSABLE]: (error) => error.message,
  [ERROR_CODES.PAYLOAD_TOO_LARGE]: () => "That file or request is too large.",
  [ERROR_CODES.RATE_LIMITED]: (error) =>
    error.retryAfterSeconds
      ? `Too many attempts. Please wait ${error.retryAfterSeconds} seconds and try again.`
      : "Too many attempts. Please wait a moment and try again.",
  [ERROR_CODES.EXPIRED]: () => "This request has expired. Please refresh the page and try again.",
  [ERROR_CODES.IDEMPOTENCY_IN_PROGRESS]: () => "Your order is already being placed. Please wait a moment.",
  // Only answered when an order with this form's key exists, so a second one must be deliberate.
  [ERROR_CODES.IDEMPOTENCY_KEY_REUSED]: () =>
    "Your order already went through with the details you entered first. Check your email or Order Lookup. To place a second order, refresh this page.",
  [ERROR_CODES.OUT_OF_STOCK]: (error) => error.message,
  [ERROR_CODES.PRICE_CHANGED]: (error) => `${error.message} Check it, then place your order again.`,
  [ERROR_CODES.VERSION_CONFLICT]: () =>
    "Someone else changed this since you opened it. Reload the page to get the latest version.",
  [ERROR_CODES.INVALID_STATE_TRANSITION]: () =>
    "This order's status was changed by someone else. The page now shows its latest status.",
  [ERROR_CODES.PAYMENT_PROVIDER]: (error) => error.message,
  [ERROR_CODES.CHALLENGE_LOCKED]: () => "Too many incorrect passcodes. Please sign in again.",
  [ERROR_CODES.ADMIN_LOGIN_REQUIRED]: () => "Staff accounts must sign in through the admin login.",
  [ERROR_CODES.SERVICE_UNAVAILABLE]: () => "The store is temporarily unavailable. Please try again in a moment.",
  [ERROR_CODES.UPSTREAM_TIMEOUT]: () => "The service is taking too long to respond. Please try again in a moment.",
};

/** User-facing text for a known `AppError`, or `null` when the error must be logged and hidden. */
export function knownErrorMessage(error: unknown): string | null {
  if (!(error instanceof AppError)) {
    return null;
  }
  const rule = USER_MESSAGES[error.code];
  return rule ? rule(error) : null;
}

/** Field-level messages from a validation `AppError`, restricted to the form's own field names. */
export function fieldErrorMessages<Field extends string>(
  error: unknown,
  allowed: readonly Field[],
): Partial<Record<Field, string>> {
  const fields: Partial<Record<Field, string>> = {};
  if (!(error instanceof AppError)) {
    return fields;
  }
  for (const item of error.fields) {
    const name = allowed.find((candidate) => candidate === item.field);
    if (name && !fields[name]) {
      fields[name] = item.message;
    }
  }
  return fields;
}

/** Generic message with a short reference the user can quote to support. */
export function genericErrorMessage(reference: string): string {
  return `${GENERIC_ERROR_MESSAGE} (Ref: ${reference})`;
}
