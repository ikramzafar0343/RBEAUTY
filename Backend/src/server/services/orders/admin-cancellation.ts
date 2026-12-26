import type { PoolClient } from "pg";

import { ORDER_STATUS } from "@/constants/order-status";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { NOT_FOUND_ERROR, paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { orderStatusEmail } from "@/server/notifications/order-status-emails";
import { orderAuditSummary } from "@/server/services/orders/order.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import type { OrderRecord } from "@/types/order";

const REQUESTED = "order.cancel_requested";

/**
 * Remembers that an admin asked for the cancellation before Stripe is called. If the answer is lost,
 * the webhook or the worker cancels the order and finishAdminCancellation knows whose decision it was.
 */
export async function recordCancelRequest(actor: AuditActor, order: OrderRecord): Promise<void> {
  await withTransaction((client) =>
    adminAuditRepository.record(
      { actor, action: REQUESTED, entityType: "order", entityId: order.id, before: orderAuditSummary(order), after: null },
      client,
    ),
  );
}

/** Audit row and customer email of an admin's cancellation, on the transaction that cancels. */
export async function recordCancellation(actor: AuditActor, before: unknown, order: OrderRecord, client: PoolClient): Promise<void> {
  await adminAuditRepository.record(
    { actor, action: "order.status_changed", entityType: "order", entityId: order.id, before, after: orderAuditSummary(order) },
    client,
  );
  const attempt = await paymentRepository.findAttemptByOrder(order.id, client);
  const mismatched = attempt !== null && attempt.mismatch_received_minor !== null;
  const email = orderStatusEmail(order, ORDER_STATUS.CANCELLED, {
    supportPhone: await storefrontService.getSupportPhone(client),
    payment: mismatched ? "mismatched" : attempt?.last_error === NOT_FOUND_ERROR ? "unknown" : undefined,
  });
  await outboxRepository.enqueue(email, client);
}

/**
 * Writes the audit row and the email for an order that is cancelled, exactly once (the caller holds the
 * order lock), in the name of the admin who asked. Orders no admin asked to cancel (shopper, expiry,
 * older orders) are left alone.
 */
export async function finishAdminCancellation(orderId: string, client: PoolClient): Promise<void> {
  const order = await orderQueries.findById(orderId, client, { forUpdate: true });
  if (order?.status !== ORDER_STATUS.CANCELLED) {
    return;
  }
  const request = await adminAuditRepository.findUnfinishedCancelRequest(orderId, client);
  if (request) {
    await recordCancellation(request.actor, request.before, order, client);
  }
}
