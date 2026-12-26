import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";

import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { AMOUNT_MISMATCH_ERROR, type PaymentAttemptRow, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { orderPlacedNotifications } from "@/server/notifications/order-notifications";
import { stripeApi, StripeApiError, type StripePaymentIntent, StripeUnknownOutcomeError } from "@/server/payments/stripe-client";
import { releaseOrderStock } from "@/server/services/orders/order.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import { ERROR_CODES } from "@/types/api";
import type { OrderRecord } from "@/types/order";

export type CardPaymentSession = {
  readonly orderNumber: string;
  readonly paymentStatus: string;
  /** Present while the customer still has to pay. */
  readonly clientSecret: string | null;
  readonly publishableKey: string | null;
  readonly amount: number;
  readonly currency: string;
};

const OPEN_ORDER_PAYMENT = new Set<string>([PAYMENT_STATUS.AWAITING_PAYMENT, PAYMENT_STATUS.PROCESSING]);
/** Stripe states in which nothing was charged and the PaymentIntent can still be canceled. */
const UNPAID_INTENT = new Set<string>(["requires_payment_method", "requires_action", "requires_confirmation"]);

function attemptStatusFor(intent: StripePaymentIntent): string {
  switch (intent.status) {
    case "succeeded":
      return "succeeded";
    case "processing":
      return "processing";
    case "canceled":
      return "canceled";
    case "requires_action":
      return "requires_action";
    default:
      return intent.last_payment_error ? "failed" : "created";
  }
}

/** Cancels an unpaid card order and returns its stock (stock is held only while pending/processing). */
async function cancelUnpaidOrder(orderId: string, client: PoolClient): Promise<void> {
  const order = await orderQueries.findById(orderId, client, { forUpdate: true });
  if (!order || !OPEN_ORDER_PAYMENT.has(order.paymentStatus)) {
    return;
  }
  if (order.status === ORDER_STATUS.PENDING || order.status === ORDER_STATUS.PROCESSING) {
    await releaseOrderStock(order, client);
    await orderRepository.updateStatus(order.id, ORDER_STATUS.CANCELLED, new Date(), client);
  }
  await paymentRepository.setOrderPaymentStatus(order.id, { paymentStatus: PAYMENT_STATUS.CANCELED }, client);
}

/**
 * Applies a PaymentIntent's state to its attempt and order (webhook, reconcile or the customer's
 * return). Idempotent and safe in any order: every transition is guarded under FOR UPDATE, and
 * "paid" can only be reached from a verified Stripe object, never from the browser.
 */
export async function applyPaymentIntent(intent: StripePaymentIntent): Promise<void> {
  await withTransaction(
    async (client) => {
      let attempt: PaymentAttemptRow | null = await paymentRepository.findAttemptByIntent(intent.id, client);
      if (!attempt && intent.metadata.order_id) {
        attempt = await paymentRepository.findAttemptByOrder(intent.metadata.order_id, client, { forUpdate: true });
        if (attempt && !attempt.provider_intent_id) {
          await paymentRepository.setIntentId(attempt.id, intent.id, client);
        }
      }
      if (!attempt) {
        logger.warn({ intentId: intent.id }, "PaymentIntent does not belong to this store; ignored");
        return;
      }
      if (attempt.status === "succeeded" || (attempt.status === "canceled" && intent.status !== "succeeded")) {
        return;
      }
      const status = attemptStatusFor(intent);
      await paymentRepository.setAttemptStatus(attempt.id, status, intent.last_payment_error?.message?.slice(0, 300) ?? null, client);
      const order = await orderQueries.findById(attempt.sales_order_id, client, { forUpdate: true });
      if (!order) {
        return;
      }
      if (intent.status === "succeeded") {
        if (intent.amount_received !== Number(attempt.amount_minor) || intent.currency.toUpperCase() !== attempt.currency) {
          logger.error({ intentId: intent.id, orderId: order.id }, "Stripe amount/currency differs from the order; not marked paid");
          await paymentRepository.setAttemptStatus(attempt.id, "failed", AMOUNT_MISMATCH_ERROR, client);
          return;
        }
        if (order.status === ORDER_STATUS.CANCELLED) {
          logger.error({ orderId: order.id, intentId: intent.id }, "Payment succeeded for a cancelled order: refund it from admin");
        }
        await paymentRepository.setOrderPaymentStatus(order.id, { paymentStatus: PAYMENT_STATUS.PAID, amountPaidMinor: intent.amount_received }, client);
        const { supportPhone } = await storefrontService.getLiveForCheckout(client);
        const paid = await orderQueries.findById(order.id, client);
        if (paid) {
          await outboxRepository.enqueue(orderPlacedNotifications(paid, supportPhone), client);
        }
        return;
      }
      if (intent.status === "canceled") {
        await cancelUnpaidOrder(order.id, client);
        return;
      }
      if (intent.status === "processing" && order.paymentStatus === PAYMENT_STATUS.AWAITING_PAYMENT) {
        await paymentRepository.setOrderPaymentStatus(order.id, { paymentStatus: PAYMENT_STATUS.PROCESSING }, client);
      }
    },
    { retries: 2 },
  );
}

/** Returns the attempt's PaymentIntent, creating it once (the attempt id is Stripe's idempotency key). */
async function intentFor(attempt: PaymentAttemptRow, order: { id: string; orderNumber: string; email: string }, secretKey: string) {
  if (attempt.provider_intent_id) {
    return stripeApi.retrievePaymentIntent(secretKey, attempt.provider_intent_id);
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

export const cardPaymentService = {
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
    if (!OPEN_ORDER_PAYMENT.has(order.paymentStatus)) {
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
    if (!OPEN_ORDER_PAYMENT.has(order.paymentStatus)) {
      return order;
    }
    const attempt = await paymentRepository.findAttemptByOrder(order.id);
    if (!attempt) {
      throw new Error(`Card order ${order.orderNumber} has no payment attempt`);
    }
    const secretKey = await paymentSettingsService.secretKey();
    const intent = await withStripeAnswer(async () => cancelIntent(await intentFor(attempt, order, secretKey), secretKey));
    await applyPaymentIntent(intent);
    const latest = await orderQueries.findById(order.id);
    if (!latest) {
      throw AppError.notFound("Order not found");
    }
    return latest;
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
      const expired = attempt.expires_at.getTime() <= Date.now();
      if (!attempt.provider_intent_id) {
        if (expired) {
          await withTransaction(async (client) => {
            await paymentRepository.setAttemptStatus(attempt.id, "canceled", "Payment window expired before checkout started", client);
            await cancelUnpaidOrder(attempt.sales_order_id, client);
          });
          canceled += 1;
        }
        continue;
      }
      // One failing attempt must not keep the others from expiring.
      try {
        let intent = await stripeApi.retrievePaymentIntent(secretKey, attempt.provider_intent_id);
        if (expired && UNPAID_INTENT.has(intent.status)) {
          intent = await cancelIntent(intent, secretKey);
          canceled += intent.status === "canceled" ? 1 : 0;
        }
        await applyPaymentIntent(intent);
      } catch (error) {
        logger.error({ err: error, attemptId: attempt.id }, "Payment attempt could not be reconciled; it is tried again next run");
      }
    }
    return { checked: attempts.length, canceled };
  },
};
