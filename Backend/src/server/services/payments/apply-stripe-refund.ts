import type { PoolClient } from "pg";

import { minorToMajor } from "@/constants/money";
import { logger } from "@/lib/logger";
import { uuidSchema } from "@/schemas/common";
import { withTransaction } from "@/server/database/query";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { refundRepository, type RefundRow, type RefundStatus } from "@/server/database/repositories/payment/refund.repository";
import { refundSentEmail } from "@/server/notifications/order-status-emails";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import type { StripeRefund } from "@/server/payments/stripe-client";
import { settleOrderMoney } from "@/server/services/payments/order-money";
import { storefrontService } from "@/server/services/storefront/storefront.service";

/** Stripe's status, never moving backwards: "failed" is final and a late "pending" event is stale. */
function nextStatus(row: RefundRow, refund: StripeRefund): RefundStatus {
  const incoming = refund.status === "succeeded" ? "succeeded" : refund.status === "failed" || refund.status === "canceled" ? "failed" : "pending";
  if (row.status === "failed" && row.provider_refund_id !== null) {
    return "failed";
  }
  return row.status === "succeeded" && incoming === "pending" ? "succeeded" : incoming;
}

/** The refund's row: ours by metadata, otherwise a refund made in the Stripe Dashboard (recorded now). */
async function lockRefundRow(refund: StripeRefund, client: PoolClient): Promise<RefundRow | null> {
  const ownId = uuidSchema.safeParse(refund.metadata.refund_id);
  const own = ownId.success ? await refundRepository.findById(ownId.data, client) : null;
  if (own) {
    return own;
  }
  const attempt = refund.payment_intent ? await paymentRepository.findAttemptByIntent(refund.payment_intent, client) : null;
  if (!attempt || refund.amount <= 0) {
    logger.warn({ stripeRefundId: refund.id }, "Refund does not belong to a payment of this store; ignored");
    return null;
  }
  await orderQueries.findById(attempt.sales_order_id, client, { forUpdate: true });
  return refundRepository.ensureExternal(
    {
      orderId: attempt.sales_order_id,
      attemptId: attempt.id,
      providerId: refund.id,
      amountMinor: refund.amount,
      reason: "Made in the Stripe Dashboard",
      source: "stripe",
    },
    client,
  );
}

/** Applies a Stripe refund (from our own call, the worker or a webhook) to its row and its order. */
export async function applyStripeRefund(refund: StripeRefund): Promise<void> {
  await withTransaction(
    async (client) => {
      const row = await lockRefundRow(refund, client);
      if (!row) {
        return;
      }
      const status = nextStatus(row, refund);
      const reason = status === "failed" ? (refund.failure_reason ?? "Stripe could not complete the refund").replace(/_/g, " ") : null;
      await refundRepository.setResult(row.id, { status, providerRefundId: refund.id, lastError: status === row.status ? row.last_error : reason }, client);
      await settleOrderMoney(row.sales_order_id, client);
      if (status === row.status) {
        return;
      }
      let order = await orderQueries.findById(row.sales_order_id, client);
      if (!order && status === "failed") {
        // The customer is owed this money again: a deleted order must come back into view.
        order = await orderRepository.restoreDeleted(row.sales_order_id, client);
        await settleOrderMoney(row.sales_order_id, client);
      }
      if (!order) {
        return;
      }
      const amount = minorToMajor(Number(row.amount_minor));
      if (status === "failed") {
        await outboxRepository.enqueue([paymentAlerts.refundFailed(order, row.id, amount, reason ?? "")], client);
      } else if (status === "succeeded") {
        await outboxRepository.enqueue(
          [refundSentEmail(order, { id: row.id, amount }, await storefrontService.getSupportPhone(client)), ...(row.source === "stripe" ? [paymentAlerts.refundedInStripe(order, row.id, amount)] : [])],
          client,
        );
      }
    },
    { retries: 2 },
  );
}
