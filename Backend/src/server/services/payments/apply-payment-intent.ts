import type { PoolClient } from "pg";

import { formatMoney, isSupportedCurrency } from "@/constants/commerce";
import { minorToMajor } from "@/constants/money";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants/order-status";
import { logger } from "@/lib/logger";
import { uuidSchema } from "@/schemas/common";
import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { NOT_FOUND_ERROR, type PaymentAttemptRow, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { orderPlacedNotifications } from "@/server/notifications/order-notifications";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import type { StripePaymentIntent } from "@/server/payments/stripe-client";
import { cancelUnpaidOrder, settleOrderMoney } from "@/server/services/payments/order-money";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import type { OrderRecord } from "@/types/order";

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

async function findAttempt(intent: StripePaymentIntent, client: PoolClient): Promise<PaymentAttemptRow | null> {
  const known = await paymentRepository.findAttemptByIntent(intent.id, client, { forUpdate: true });
  const orderId = uuidSchema.safeParse(intent.metadata.order_id);
  if (known || !orderId.success) {
    return known;
  }
  const attempt = await paymentRepository.findAttemptByOrder(orderId.data, client, { forUpdate: true });
  if (attempt && !attempt.provider_intent_id) {
    await paymentRepository.setIntentId(attempt.id, intent.id, client);
  }
  return attempt;
}

/** A PaymentIntent without an attempt: not ours, unless its metadata names one of this store's orders. */
async function reportUnknownIntent(intent: StripePaymentIntent, client: PoolClient): Promise<void> {
  const orderId = uuidSchema.safeParse(intent.metadata.order_id);
  if (!orderId.success || intent.status !== "succeeded") {
    logger.warn({ intentId: intent.id }, "PaymentIntent does not belong to this store; ignored");
    return;
  }
  logger.error({ intentId: intent.id, orderId: orderId.data }, "Payment succeeded for an order that is not in the database");
  const alert = paymentAlerts.unknownOrder(orderId.data, intent.id, minorToMajor(intent.amount_received), intent.currency.toUpperCase());
  await outboxRepository.enqueue([alert], client);
}

/** "42.00 PKR" style for a currency the store cannot format, e.g. Stripe's zero-decimal ones. */
function receivedText(intent: StripePaymentIntent): string {
  const currency = intent.currency.toUpperCase();
  const amount = minorToMajor(intent.amount_received);
  return isSupportedCurrency(currency) ? formatMoney(amount, currency) : `${amount} ${currency}`;
}

async function applySuccess(intent: StripePaymentIntent, attempt: PaymentAttemptRow, order: OrderRecord, client: PoolClient): Promise<void> {
  if (intent.amount_received !== Number(attempt.amount_minor) || intent.currency.toUpperCase() !== attempt.currency) {
    logger.error({ intentId: intent.id, orderId: order.id }, "Stripe amount/currency differs from the order; not marked paid");
    await paymentRepository.markMismatch(attempt.id, intent.amount_received, client);
    await outboxRepository.enqueue([paymentAlerts.mismatch(order, intent.id, receivedText(intent))], client);
    return;
  }
  await paymentRepository.setOrderPaymentStatus(order.id, { paymentStatus: PAYMENT_STATUS.PAID, amountPaidMinor: intent.amount_received }, client);
  // A refund or dispute event may have been applied before this one.
  await settleOrderMoney(order.id, client);
  if (order.status === ORDER_STATUS.CANCELLED) {
    logger.error({ orderId: order.id, intentId: intent.id }, "Payment succeeded for a cancelled order: refund it from admin");
    await outboxRepository.enqueue([paymentAlerts.paidAfterCancel(order, intent.id, minorToMajor(intent.amount_received))], client);
    return;
  }
  const { supportPhone } = await storefrontService.getLiveForCheckout(client);
  const paid = await orderQueries.findById(order.id, client);
  if (paid) {
    await outboxRepository.enqueue(orderPlacedNotifications(paid, supportPhone), client);
  }
}

/**
 * Applies a PaymentIntent's state to its attempt and order (webhook, reconcile or the customer's
 * return). Idempotent and safe in any order: every transition is guarded under FOR UPDATE, and
 * "paid" can only be reached from a verified Stripe object, never from the browser.
 */
export async function applyPaymentIntent(intent: StripePaymentIntent): Promise<void> {
  await withTransaction(
    async (client) => {
      const attempt = await findAttempt(intent, client);
      if (!attempt) {
        await reportUnknownIntent(intent, client);
        return;
      }
      if (attempt.status === "succeeded" || (attempt.status === "canceled" && intent.status !== "succeeded")) {
        if (attempt.last_error === NOT_FOUND_ERROR && intent.status === "canceled") {
          // Known now: it was never paid and can't be any more.
          await paymentRepository.setAttemptStatus(attempt.id, "canceled", null, client);
        }
        return;
      }
      await paymentRepository.setAttemptStatus(attempt.id, attemptStatusFor(intent), intent.last_payment_error?.message?.slice(0, 300) ?? null, client);
      let order = await orderQueries.findById(attempt.sales_order_id, client, { forUpdate: true });
      if (!order && intent.status === "succeeded") {
        // Money for a deleted order: the order must be visible again so it can be refunded.
        order = await orderRepository.restoreDeleted(attempt.sales_order_id, client);
      }
      if (!order) {
        return;
      }
      if (intent.status === "succeeded") {
        await applySuccess(intent, attempt, order, client);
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
