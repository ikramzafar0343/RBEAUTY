import { randomUUID } from "node:crypto";

import { isPaymentOpen, PAYMENT_METHODS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { type PaymentAttemptRow, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { stripeApi, StripeApiError, type StripePaymentIntent, StripeUnknownOutcomeError } from "@/server/payments/stripe-client";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import { closeMissingPayment, isExpired, isMissingAtStripe } from "@/server/services/payments/close-missing-payment";
import { cancelUnpaidOrder } from "@/server/services/payments/order-money";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { ERROR_CODES } from "@/types/api";
import type { OrderRecord } from "@/types/order";

/** What the confirmation page polls while a payment is being confirmed. */
export type OrderPaymentState = { readonly paymentStatus: string; readonly open: boolean };

export type CardPaymentSession = {
  readonly orderNumber: string;
  readonly paymentStatus: string;
  /** Present while the customer still has to pay. */
  readonly clientSecret: string | null;
  readonly publishableKey: string | null;
  readonly amount: number;
  readonly currency: string;
};

/** Stripe states in which nothing was charged and the PaymentIntent can still be canceled. */
const UNPAID_INTENT = new Set<string>(["requires_payment_method", "requires_action", "requires_confirmation"]);

/**
 * Returns the attempt's PaymentIntent, creating it once (the attempt id is Stripe's idempotency key) and
 * only inside the payment window: a key change relies on no payment starting after it.
 */
async function intentFor(attempt: PaymentAttemptRow, order: { id: string; orderNumber: string; email: string }, secretKey: string) {
  if (attempt.provider_intent_id) {
    return stripeApi.retrievePaymentIntent(secretKey, attempt.provider_intent_id);
  }
  if (isExpired(attempt)) {
    throw AppError.conflict("The time to pay for this order has ended. Please place the order again.");
  }
  const intent = await stripeApi.createPaymentIntent(
    secretKey,
    { amountMinor: Number(attempt.amount_minor), currency: attempt.currency, orderId: order.id, orderNumber: order.orderNumber, email: order.email },
    attempt.id,
  );
  await paymentRepository.setIntentId(attempt.id, intent.id);
  return intent;
}

/** Turns "Stripe did not answer" into a retryable 503; the order keeps its current state. */
async function withStripeAnswer<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof StripeUnknownOutcomeError) {
      throw new AppError("The payment service is slow to answer. Please try again.", 503, ERROR_CODES.SERVICE_UNAVAILABLE, [], 5);
    }
    throw error;
  }
}

/**
 * Cancels an unpaid PaymentIntent. If the customer paid in the same moment, returns that state instead.
 * Canceling the same intent again is harmless, so each call has its own key: Stripe replays the stored
 * answer of a reused key, which would repeat one temporary failure for a day.
 */
async function cancelIntent(intent: StripePaymentIntent, secretKey: string): Promise<StripePaymentIntent> {
  if (!UNPAID_INTENT.has(intent.status)) {
    return intent;
  }
  try {
    return await stripeApi.cancelPaymentIntent(secretKey, intent.id, `cancel-${randomUUID()}`);
  } catch (error) {
    if (!(error instanceof StripeApiError)) {
      throw error;
    }
    const latest = await stripeApi.retrievePaymentIntent(secretKey, intent.id);
    if (UNPAID_INTENT.has(latest.status)) {
      // 409: another request is changing this intent right now.
      throw error.status === 409 ? new StripeUnknownOutcomeError(error.message) : error;
    }
    return latest;
  }
}

/**
 * Closes an open card payment at Stripe and applies the answer: afterwards the order is cancelled, or
 * paid when the customer was faster. Nothing changes when Stripe does not answer.
 */
export async function closeOpenPayment(order: OrderRecord): Promise<OrderRecord> {
  const attempt = await paymentRepository.findAttemptByOrder(order.id);
  if (!attempt) {
    throw new Error(`Card order ${order.orderNumber} has no payment attempt`);
  }
  const secretKey = await paymentSettingsService.secretKey();
  if (isExpired(attempt)) {
    await reconcileAttempt(attempt, secretKey);
  } else {
    await applyPaymentIntent(await cancelIntent(await intentFor(attempt, order, secretKey), secretKey));
  }
  const latest = await orderQueries.findById(order.id);
  if (!latest) {
    throw AppError.notFound("Order not found");
  }
  return latest;
}

/**
 * Brings one attempt up to date with Stripe and cancels it when its payment window passed. Never
 * charges or re-creates anything. Returns whether this call cancelled the payment.
 */
export async function reconcileAttempt(attempt: PaymentAttemptRow, secretKey: string): Promise<{ canceled: boolean }> {
  const expired = isExpired(attempt);
  if (!attempt.provider_intent_id) {
    if (expired) {
      await withTransaction(async (client) => {
        await paymentRepository.setAttemptStatus(attempt.id, "canceled", "Payment window expired before checkout started", client);
        await cancelUnpaidOrder(attempt.sales_order_id, client);
      });
    }
    return { canceled: expired };
  }
  let intent: StripePaymentIntent;
  let canceled = false;
  try {
    intent = await stripeApi.retrievePaymentIntent(secretKey, attempt.provider_intent_id);
    if (expired && UNPAID_INTENT.has(intent.status)) {
      intent = await cancelIntent(intent, secretKey);
      canceled = intent.status === "canceled";
    }
  } catch (error) {
    if (!isMissingAtStripe(error) || !expired) {
      throw error;
    }
    await closeMissingPayment(attempt.id, attempt.sales_order_id);
    return { canceled: attempt.status !== "canceled" };
  }
  await applyPaymentIntent(intent);
  return { canceled };
}

export const cardPaymentService = {
  /**
   * Payment state for the confirmation page: one order read, plus one Stripe read while the payment is
   * open (covers a webhook that has not arrived yet).
   */
  async status(orderNumber: string, email: string): Promise<OrderPaymentState> {
    const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    const attempt = isPaymentOpen(order) ? await paymentRepository.findAttemptByOrder(order.id) : null;
    const intentId = attempt?.provider_intent_id;
    if (!intentId) {
      return { paymentStatus: order.paymentStatus, open: isPaymentOpen(order) };
    }
    const secretKey = await paymentSettingsService.secretKey();
    await applyPaymentIntent(await withStripeAnswer(() => stripeApi.retrievePaymentIntent(secretKey, intentId)));
    const latest = (await orderQueries.findById(order.id)) ?? order;
    return { paymentStatus: latest.paymentStatus, open: isPaymentOpen(latest) };
  },

  /**
   * Payment session for the checkout page. The caller proves ownership with order number + email
   * (same check as Order Lookup). Repeat calls return the same PaymentIntent.
   */
  async session(orderNumber: string, email: string): Promise<CardPaymentSession> {
    const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
    if (!order || order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
      throw AppError.notFound("Order not found");
    }
    const base = { orderNumber: order.orderNumber, amount: order.total, currency: order.currency };
    if (!isPaymentOpen(order)) {
      return { ...base, paymentStatus: order.paymentStatus, clientSecret: null, publishableKey: null };
    }
    const attempt = await paymentRepository.findAttemptByOrder(order.id);
    if (!attempt) {
      throw new Error(`Card order ${order.orderNumber} has no payment attempt`);
    }
    const [secretKey, config] = await Promise.all([paymentSettingsService.secretKey(), paymentSettingsService.publicConfig()]);
    const intent = await withStripeAnswer(() => intentFor(attempt, order, secretKey));
    if (intent.status === "succeeded" || intent.status === "processing" || intent.status === "canceled") {
      await applyPaymentIntent(intent);
      const latest = await orderQueries.findById(order.id);
      return { ...base, paymentStatus: latest?.paymentStatus ?? order.paymentStatus, clientSecret: null, publishableKey: null };
    }
    return { ...base, paymentStatus: order.paymentStatus, clientSecret: intent.client_secret, publishableKey: config.publishableKey };
  },

  /**
   * The customer leaves the card step: cancels the PaymentIntent at Stripe first, so it can no longer
   * be charged, then the order, and returns the stock. Repeat calls change nothing. An order that is
   * already paid (or being charged) is returned as it is.
   */
  async cancel(orderNumber: string, email: string): Promise<OrderRecord> {
    const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
    if (!order || order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
      throw AppError.notFound("Order not found");
    }
    if (!isPaymentOpen(order)) {
      return order;
    }
    return withStripeAnswer(() => closeOpenPayment(order));
  },

  /**
   * Worker job: looks up open attempts with Stripe (missed webhooks) and cancels the ones whose
   * payment window passed, returning their stock. Never charges or re-creates anything.
   */
  async reconcileOpenAttempts(limit = 20): Promise<{ checked: number; canceled: number }> {
    const attempts = await paymentRepository.listAttemptsToReconcile(new Date(Date.now() - 5 * 60 * 1000), limit);
    if (attempts.length === 0) {
      return { checked: 0, canceled: 0 };
    }
    const secretKey = await paymentSettingsService.secretKey();
    let canceled = 0;
    for (const attempt of attempts) {
      // One failing attempt must not keep the others from expiring.
      try {
        canceled += (await reconcileAttempt(attempt, secretKey)).canceled ? 1 : 0;
      } catch (error) {
        logger.error({ err: error, attemptId: attempt.id }, "Payment attempt could not be reconciled; it is tried again next run");
      }
      await paymentRepository.touchAttempt(attempt.id);
    }
    return { checked: attempts.length, canceled };
  },
};
