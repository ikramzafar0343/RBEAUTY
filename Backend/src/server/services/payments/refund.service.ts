import { majorToMinor, minorToMajor } from "@/constants/money";
import { PAYMENT_METHODS, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { paymentRepository, type RefundRow } from "@/server/database/repositories/payment/payment.repository";
import { stripeApi, StripeApiError, type StripeRefund } from "@/server/payments/stripe-client";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";

const REFUNDABLE = new Set<string>([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.DISPUTED]);

export type RefundView = {
  readonly id: string;
  readonly amount: number;
  readonly reason: string;
  readonly status: string;
  readonly error: string | null;
  readonly createdAt: string;
};

function toView(row: RefundRow): RefundView {
  return {
    id: row.id,
    amount: minorToMajor(Number(row.amount_minor)),
    reason: row.reason,
    status: row.status,
    error: row.last_error,
    createdAt: row.created_at.toISOString(),
  };
}

/** Recomputes the order's refunded amount and payment status from succeeded refunds. */
async function settleOrderRefunds(orderId: string, client: Parameters<typeof paymentRepository.succeededRefundMinor>[1]): Promise<void> {
  const order = await orderQueries.findById(orderId, client, { forUpdate: true });
  if (!order) {
    return;
  }
  const refunded = await paymentRepository.succeededRefundMinor(orderId, client);
  const paid = majorToMinor(order.amountPaid);
  const status =
    order.paymentStatus === PAYMENT_STATUS.DISPUTED
      ? PAYMENT_STATUS.DISPUTED
      : refunded === 0
        ? PAYMENT_STATUS.PAID
        : refunded >= paid
          ? PAYMENT_STATUS.REFUNDED
          : PAYMENT_STATUS.PARTIALLY_REFUNDED;
  await paymentRepository.setOrderPaymentStatus(orderId, { paymentStatus: status, amountRefundedMinor: refunded }, client);
}

/** Applies a Stripe refund object (from our call or a webhook) to its refund row. */
export async function applyStripeRefund(refund: StripeRefund): Promise<void> {
  const refundId = refund.metadata.refund_id;
  if (!refundId) {
    logger.warn({ stripeRefundId: refund.id }, "Refund made outside the admin panel; not tracked");
    return;
  }
  await withTransaction(async (client) => {
    const row = await paymentRepository.findRefund(refundId, client);
    if (!row) {
      return;
    }
    const status = refund.status === "succeeded" ? "succeeded" : refund.status === "failed" || refund.status === "canceled" ? "failed" : "pending";
    await paymentRepository.setRefundResult(row.id, { status, providerRefundId: refund.id, lastError: status === "failed" ? "Stripe refund failed" : null }, client);
    await settleOrderRefunds(row.sales_order_id, client);
  });
}

export const refundService = {
  async list(orderId: string): Promise<RefundView[]> {
    return (await paymentRepository.listRefunds(orderId)).map(toView);
  },

  /**
   * Full or partial refund. The amount is reserved in PostgreSQL before Stripe is called, so two
   * concurrent refunds can never exceed what was paid; `requestKey` makes a retried click safe.
   */
  async create(actor: AuditActor, orderId: string, input: { amount: number; reason: string; requestKey: string }): Promise<RefundView> {
    const amountMinor = majorToMinor(input.amount);
    const reserved = await withTransaction(
      async (client) => {
        const existing = await paymentRepository.findRefundByKey(input.requestKey, client);
        if (existing) {
          return existing;
        }
        const order = await orderQueries.findById(orderId, client, { forUpdate: true });
        if (!order || order.paymentMethod !== PAYMENT_METHODS.ONLINE || !REFUNDABLE.has(order.paymentStatus)) {
          throw AppError.validation([{ field: "amount", message: "Only paid card orders can be refunded." }]);
        }
        const attempt = await paymentRepository.findAttemptByOrder(orderId, client);
        if (!attempt?.provider_intent_id) {
          throw AppError.validation([{ field: "amount", message: "This order has no Stripe payment to refund." }]);
        }
        const available = majorToMinor(order.amountPaid) - (await paymentRepository.reservedRefundMinor(orderId, client));
        if (amountMinor <= 0 || amountMinor > available) {
          throw AppError.validation([{ field: "amount", message: `You can refund up to ${minorToMajor(Math.max(0, available))}.` }]);
        }
        const row = await paymentRepository.insertRefund(
          { orderId, attemptId: attempt.id, requestKey: input.requestKey, amountMinor, reason: input.reason, createdBy: actor.id },
          client,
        );
        if (!row) {
          throw AppError.conflict("This refund request is already being processed");
        }
        await adminAuditRepository.record(
          { actor, action: "refund.requested", entityType: "refund", entityId: row.id, before: null, after: { orderId, amount: input.amount, reason: input.reason } },
          client,
        );
        return row;
      },
      { retries: 2 },
    );
    if (reserved.status !== "pending") {
      return toView(reserved);
    }
    const order = await orderQueries.findById(orderId);
    const attempt = await paymentRepository.findAttemptByOrder(orderId);
    const secretKey = await paymentSettingsService.secretKey();
    try {
      const refund = await stripeApi.createRefund(
        secretKey,
        { paymentIntentId: attempt?.provider_intent_id ?? "", amountMinor: Number(reserved.amount_minor), refundId: reserved.id, orderNumber: order?.orderNumber ?? "" },
        reserved.id,
      );
      await applyStripeRefund(refund);
    } catch (error) {
      if (!(error instanceof StripeApiError)) {
        // Unknown outcome: the row stays pending; the webhook or a retried click (same key) settles it.
        logger.error({ refundId: reserved.id, err: error instanceof Error ? error.message : String(error) }, "Refund outcome unknown");
        throw new AppError("Stripe did not confirm the refund yet. Check again in a minute.", 503, "SERVICE_UNAVAILABLE");
      }
      await withTransaction(async (client) => {
        await paymentRepository.setRefundResult(reserved.id, { status: "failed", lastError: error.message.slice(0, 300) }, client);
      });
      throw AppError.validation([{ field: "amount", message: `Stripe refused the refund: ${error.message}` }]);
    }
    const latest = (await paymentRepository.listRefunds(orderId)).find((row) => row.id === reserved.id);
    return toView(latest ?? reserved);
  },
};
