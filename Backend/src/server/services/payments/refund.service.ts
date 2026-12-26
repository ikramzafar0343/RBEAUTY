import type { PoolClient } from "pg";

import { formatMoney } from "@/constants/commerce";
import { majorToMinor, minorToMajor } from "@/constants/money";
import { PAYMENT_METHODS, PAYMENT_STATUS } from "@/constants/order-status";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { refundRepository, type RefundRow } from "@/server/database/repositories/payment/refund.repository";
import { paymentAlerts } from "@/server/notifications/payment-alerts";
import { stripeApi, StripeApiError, StripeUnknownOutcomeError } from "@/server/payments/stripe-client";
import { applyStripeRefund } from "@/server/services/payments/apply-stripe-refund";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import type { OrderRecord } from "@/types/order";

const REFUNDABLE = new Set<string>([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.DISPUTED]);
/** Stripe replays an idempotency key for at least 24 hours; after this a key could refund twice. */
const KEY_SAFE_MS = 23 * 60 * 60 * 1000;

export type RefundView = {
  readonly id: string;
  readonly amount: number;
  readonly reason: string;
  readonly status: string;
  /** admin | stripe (made in the Stripe Dashboard) | dispute (lost chargeback) */
  readonly source: string;
  readonly error: string | null;
  readonly createdAt: string;
};

export function toRefundView(row: RefundRow): RefundView {
  return {
    id: row.id,
    amount: minorToMajor(Number(row.amount_minor)),
    reason: row.reason,
    status: row.status,
    source: row.source,
    error: row.last_error,
    createdAt: row.created_at.toISOString(),
  };
}

/** Stripe answered no, so nothing was refunded. 409 means the same request is still running. */
function isRefusal(error: unknown): error is StripeApiError {
  return error instanceof StripeApiError && error.status !== 409;
}

async function reload(row: RefundRow): Promise<RefundRow> {
  return (await refundRepository.findById(row.id)) ?? row;
}

/** Ends a refund Stripe never made; its amount can be refunded again. */
async function failRefund(row: RefundRow, reason: string, notifyOwner: boolean): Promise<void> {
  await withTransaction(async (client) => {
    const current = await refundRepository.findById(row.id, client);
    if (current?.status !== "pending") {
      return;
    }
    await refundRepository.setResult(row.id, { status: "failed", lastError: reason.slice(0, 300) }, client);
    const order = notifyOwner ? await orderQueries.findById(row.sales_order_id, client) : null;
    if (order) {
      await outboxRepository.enqueue([paymentAlerts.refundFailed(order, row.id, minorToMajor(Number(row.amount_minor)), reason)], client);
    }
  });
}

/** Asks Stripe for the refund. The row id is the idempotency key, so asking again is the same refund. */
async function sendToStripe(row: RefundRow, intentId: string, orderNumber: string, secretKey: string): Promise<void> {
  const refund = await stripeApi.createRefund(
    secretKey,
    { paymentIntentId: intentId, amountMinor: Number(row.amount_minor), refundId: row.id, orderNumber },
    row.id,
  );
  await applyStripeRefund(refund);
}

/**
 * Finds out what happened to a refund without an answer: looks it up at Stripe first, asks again with
 * the same key only while Stripe still remembers that key, and otherwise ends it as not made.
 */
export async function resolvePendingRefund(row: RefundRow, secretKey: string, notifyOwner: boolean): Promise<void> {
  if (row.provider_refund_id) {
    await applyStripeRefund(await stripeApi.retrieveRefund(secretKey, row.provider_refund_id));
    return;
  }
  const [attempt, order] = await Promise.all([
    paymentRepository.findAttemptByOrder(row.sales_order_id),
    orderQueries.findById(row.sales_order_id),
  ]);
  if (!attempt?.provider_intent_id) {
    throw new Error(`Refund ${row.id} has no Stripe payment`);
  }
  const known = await stripeApi.listRefunds(secretKey, attempt.provider_intent_id);
  const match = known.data.find((refund) => refund.metadata.refund_id === row.id);
  if (match) {
    await applyStripeRefund(match);
    return;
  }
  if (known.has_more) {
    throw new Error(`Refund ${row.id} was not among the first 100 refunds of its payment`);
  }
  if (Date.now() - row.created_at.getTime() >= KEY_SAFE_MS) {
    await failRefund(row, "Stripe has no record of this refund.", notifyOwner);
    return;
  }
  try {
    await sendToStripe(row, attempt.provider_intent_id, order?.orderNumber ?? "", secretKey);
  } catch (error) {
    if (!isRefusal(error)) {
      throw error;
    }
    await failRefund(row, error.message, notifyOwner);
  }
}

/** Not resolved: queued again. After the key expired nothing can be resent, so the owner has to know. */
async function keepPending(row: RefundRow, error: unknown): Promise<void> {
  const reason = (error instanceof Error ? error.message : String(error)).slice(0, 300);
  logger.error({ refundId: row.id, err: reason }, "Refund could not be reconciled; it is tried again");
  const noAnswer = error instanceof StripeUnknownOutcomeError || error instanceof AppError;
  if (noAnswer || Date.now() - row.created_at.getTime() < KEY_SAFE_MS) {
    await refundRepository.touch(row.id);
    return;
  }
  await withTransaction(async (client) => {
    await refundRepository.touch(row.id, reason, client);
    const order = await orderQueries.findById(row.sales_order_id, client);
    if (order) {
      await outboxRepository.enqueue([paymentAlerts.refundUnchecked(order, row.id, minorToMajor(Number(row.amount_minor)), reason)], client);
    }
  });
}

export const refundService = {
  async list(orderId: string): Promise<RefundView[]> {
    return (await refundRepository.listByOrder(orderId)).map(toRefundView);
  },

  /**
   * Reserves a refund on the locked order: the amount counts against the payment before Stripe is
   * asked, so concurrent refunds can never exceed what was paid. `amountMinor` "rest" = everything left.
   */
  async reserve(
    input: { actor: AuditActor; order: OrderRecord; amountMinor: number | "rest"; reason: string; requestKey: string },
    client: PoolClient,
  ): Promise<RefundRow | null> {
    const { actor, order, reason, requestKey } = input;
    if (order.paymentMethod !== PAYMENT_METHODS.ONLINE || !REFUNDABLE.has(order.paymentStatus)) {
      throw AppError.validation([{ field: "amount", message: "Only paid card orders can be refunded." }]);
    }
    const attempt = await paymentRepository.findAttemptByOrder(order.id, client);
    if (!attempt?.provider_intent_id) {
      throw AppError.validation([{ field: "amount", message: "This order has no Stripe payment to refund." }]);
    }
    const available = Math.max(0, majorToMinor(order.amountPaid) - (await refundRepository.reservedMinor(order.id, client)));
    const amountMinor = input.amountMinor === "rest" ? available : input.amountMinor;
    if (input.amountMinor === "rest" && available === 0) {
      return null;
    }
    if (amountMinor <= 0 || amountMinor > available) {
      throw AppError.validation([{ field: "amount", message: `You can refund up to ${formatMoney(minorToMajor(available), order.currency)}.` }]);
    }
    const row = await refundRepository.insert({ orderId: order.id, attemptId: attempt.id, requestKey, amountMinor, reason, createdBy: actor.id }, client);
    if (!row) {
      throw AppError.conflict("This refund request is already being processed");
    }
    await adminAuditRepository.record(
      { actor, action: "refund.requested", entityType: "refund", entityId: row.id, before: null, after: { orderId: order.id, amount: minorToMajor(amountMinor), reason } },
      client,
    );
    return row;
  },

  /** Sends a freshly reserved refund. Without an answer it stays pending and the worker settles it. */
  async dispatch(row: RefundRow, order: OrderRecord, secretKey: string, options: { notifyOwner?: boolean } = {}): Promise<RefundRow> {
    const attempt = await paymentRepository.findAttemptByOrder(row.sales_order_id);
    try {
      await sendToStripe(row, attempt?.provider_intent_id ?? "", order.orderNumber, secretKey);
    } catch (error) {
      if (isRefusal(error)) {
        await failRefund(row, error.message, options.notifyOwner ?? false);
      } else {
        logger.error({ refundId: row.id, err: error instanceof Error ? error.message : String(error) }, "Refund outcome unknown; the worker checks it");
      }
    }
    return reload(row);
  },

  /**
   * Full or partial refund. `requestKey` makes a retried click the same refund; after Stripe refused
   * it, the same key reports that refusal again and a new attempt needs a new key.
   */
  async create(actor: AuditActor, orderId: string, input: { amount: number; reason: string; requestKey: string }): Promise<RefundView> {
    const amountMinor = majorToMinor(input.amount);
    const secretKey = await paymentSettingsService.secretKey();
    const reserved = await withTransaction(
      async (client) => {
        const order = await orderQueries.findById(orderId, client, { forUpdate: true });
        if (!order) {
          throw AppError.notFound("Order not found");
        }
        const existing = await refundRepository.findByKey(input.requestKey, client);
        if (existing) {
          if (existing.sales_order_id !== orderId || Number(existing.amount_minor) !== amountMinor) {
            throw domainErrors.idempotencyKeyReused();
          }
          return { row: existing, order, fresh: false };
        }
        const row = await this.reserve({ actor, order, amountMinor, reason: input.reason, requestKey: input.requestKey }, client);
        return row ? { row, order, fresh: true } : null;
      },
      { retries: 2 },
    );
    if (!reserved) {
      throw new Error("A refund with an amount was not reserved");
    }
    let row = reserved.row;
    if (reserved.fresh) {
      row = await this.dispatch(row, reserved.order, secretKey);
    } else if (row.status === "pending") {
      try {
        await resolvePendingRefund(row, secretKey, false);
      } catch (error) {
        logger.warn({ refundId: row.id, err: error instanceof Error ? error.message : String(error) }, "Refund still has no answer");
      }
      row = await reload(row);
    }
    if (row.status === "failed") {
      throw AppError.validation([{ field: "amount", message: `The refund was not made. Stripe said: ${row.last_error ?? "no reason given"}` }]);
    }
    return toRefundView(row);
  },

  /** Worker job: settles refunds whose answer never arrived (timeout, missed webhook). */
  async reconcilePending(limit = 20): Promise<{ checked: number }> {
    const rows = await refundRepository.listPending(limit);
    if (rows.length === 0) {
      return { checked: 0 };
    }
    const secretKey = await paymentSettingsService.secretKey();
    for (const row of rows) {
      try {
        await resolvePendingRefund(row, secretKey, true);
      } catch (error) {
        await keepPending(row, error);
      }
    }
    return { checked: rows.length };
  },
};
