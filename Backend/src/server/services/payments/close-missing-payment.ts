import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { type PaymentAttemptRow, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import { StripeApiError } from "@/server/payments/stripe-client";
import { cancelUnpaidOrder } from "@/server/services/payments/order-money";

/** The saved key's Stripe account does not have this object: it belongs to a previous account or mode. */
export function isMissingAtStripe(error: unknown): boolean {
  return error instanceof StripeApiError && error.code === "resource_missing";
}

/**
 * Ends a payment whose window has passed and that the saved key can't find: cancels the unpaid order,
 * returns its stock and asks the owner to check the previous account. A payment reported later still
 * reaches the order (applyPaymentIntent accepts "succeeded" on a canceled attempt).
 */
export async function closeMissingPayment(attemptId: string, orderId: string): Promise<void> {
  await withTransaction(
    async (client) => {
      const attempt = await paymentRepository.findAttemptByOrder(orderId, client, { forUpdate: true });
      if (attempt?.id !== attemptId || attempt.status === "succeeded" || attempt.status === "canceled") {
        return;
      }
      await paymentRepository.setAttemptStatus(attempt.id, "canceled", "Not found at Stripe with the saved key", client);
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
