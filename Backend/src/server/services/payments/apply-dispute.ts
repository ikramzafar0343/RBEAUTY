import { minorToMajor } from "@/constants/money";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { disputeRepository } from "@/server/database/repositories/payment/dispute.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { refundRepository } from "@/server/database/repositories/payment/refund.repository";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import type { StripeDispute } from "@/server/payments/stripe-client";
import { settleOrderMoney } from "@/server/services/payments/order-money";

/**
 * Opens or closes a dispute (chargeback) on its order. A lost dispute is booked like a refund, because
 * the bank gave the customer the money back.
 */
export async function applyDispute(dispute: StripeDispute, closed: boolean): Promise<void> {
  await withTransaction(
    async (client) => {
      const attempt = dispute.payment_intent ? await paymentRepository.findAttemptByIntent(dispute.payment_intent, client) : null;
      if (!attempt) {
        logger.warn({ disputeId: dispute.id }, "Dispute does not belong to a payment of this store; ignored");
        return;
      }
      const orderId = attempt.sales_order_id;
      const order =
        (await orderQueries.findById(orderId, client, { forUpdate: true })) ?? (await orderRepository.restoreDeleted(orderId, client));
      const { changed } = await disputeRepository.record(
        { id: dispute.id, orderId, amountMinor: dispute.amount, reason: dispute.reason, status: dispute.status, closed },
        client,
      );
      if (!order || !changed) {
        return;
      }
      const amount = minorToMajor(dispute.amount);
      logger.error({ orderId, disputeId: dispute.id, status: dispute.status }, closed ? "Dispute closed" : "Card payment disputed (chargeback)");
      const lost = closed && dispute.status === "lost";
      if (lost) {
        const left = Number(attempt.amount_minor) - (await refundRepository.succeededMinor(orderId, client));
        const lostMinor = Math.min(dispute.amount, left);
        if (lostMinor > 0) {
          const row = await refundRepository.ensureExternal(
            { orderId, attemptId: attempt.id, providerId: dispute.id, amountMinor: lostMinor, reason: "Dispute lost", source: "dispute" },
            client,
          );
          await refundRepository.setResult(row.id, { status: "succeeded" }, client);
        }
      }
      await outboxRepository.enqueue(
        [closed ? paymentAlerts.disputeClosed(order, dispute.id, amount, lost) : paymentAlerts.disputeOpened(order, dispute.id, amount, dispute.reason)],
        client,
      );
      await settleOrderMoney(orderId, client);
    },
    { retries: 2 },
  );
}
