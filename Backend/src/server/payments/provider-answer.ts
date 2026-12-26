import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { StripeApiError, StripeUnknownOutcomeError } from "@/server/payments/stripe-client";
import { ERROR_CODES } from "@/types/api";

/** A Stripe problem in words an admin can act on (code PAYMENT_PROVIDER is shown as it is). */
export function providerError(message: string, statusCode: 502 | 503 = 502): AppError {
  return new AppError(message, statusCode, ERROR_CODES.PAYMENT_PROVIDER);
}

/** Runs an admin's Stripe call and explains a refusal or a missing answer. Other errors pass through. */
export async function withProviderAnswer<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof StripeUnknownOutcomeError) {
      logger.warn({ err: error.message }, "Stripe did not answer an admin request");
      throw providerError("Stripe did not answer, so nothing was changed here. Try again in a minute.", 503);
    }
    if (error instanceof StripeApiError) {
      throw providerError(`Stripe refused this: ${error.message}`);
    }
    throw error;
  }
}
