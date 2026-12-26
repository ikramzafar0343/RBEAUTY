import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { NOT_FOUND_ERROR, type PaymentAttemptRow, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import { StripeApiError } from "@/server/payments/stripe-client";
import { cancelUnpaidOrder } from "@/server/services/payments/order-money";

/** The saved key's Stripe account does not have this object: it belongs to a previous account or mode. */
export function isMissingAtStripe(error: unknown): boolean {
  return error instanceof StripeApiError && error.code === "resource_missing";
}

/**
 * Closes a payment whose window has passed and that the saved key can't find: cancels the order, returns
 * its stock and tells the owner that nobody knows whether it was paid. The attempt stays marked
 * NOT_FOUND_ERROR, so the worker looks it up again; money found later reaches the cancelled order.
 */
export async function closeMissingPayment(attemptId: string, orderId: string): Promise<void> {
  await withTransaction(
    async (client) => {
      const attempt = await paymentRepository.findAttemptByOrder(orderId, client, { forUpdate: true });
      if (attempt?.id !== attemptId || attempt.status === "succeeded" || attempt.status === "canceled") {
        return;
      }
      await paymentRepository.setAttemptStatus(attempt.id, "canceled", NOT_FOUND_ERROR, client);
      await cancelUnpaidOrder(orderId, client);
      const order = await orderQueries.findById(orderId, client);
      if (order) {
        await outboxRepository.enqueue([paymentAlerts.paymentNotFound(order, attempt.provider_intent_id ?? attempt.id)], client);
      }
    },
    { retries: 2 },
  );
}

export function isExpired(attempt: PaymentAttemptRow): boolean {
  return attempt.expires_at.getTime() <= Date.now();
}
