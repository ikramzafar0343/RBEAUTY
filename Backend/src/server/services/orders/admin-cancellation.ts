import type { PoolClient } from "pg";

import { ORDER_STATUS } from "@/constants/order-status";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { orderStatusEmail } from "@/server/notifications/order-status-emails";
import { orderAuditSummary } from "@/server/services/orders/order.service";
import type { OrderRecord } from "@/types/order";

const REQUESTED = "order.cancel_requested";

/**
 * Remembers that an admin asked for the cancellation before Stripe is called. If the answer is lost,
 * the webhook cancels the order and finishAdminCancellation still knows whose decision it was.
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
  await outboxRepository.enqueue(orderStatusEmail(order, ORDER_STATUS.CANCELLED), client);
}

/**
 * Writes the audit row and the email for an order that Stripe's answer already cancelled, exactly once
 * (under the order lock), in the name of the admin who asked. Orders no admin asked to cancel (shopper, expiry, older orders) are left alone.
 */
export async function finishAdminCancellation(orderId: string): Promise<void> {
  await withTransaction(
    async (client) => {
      const order = await orderQueries.findById(orderId, client, { forUpdate: true });
      if (order?.status !== ORDER_STATUS.CANCELLED) {
        return;
      }
      const request = await adminAuditRepository.findUnfinishedCancelRequest(orderId, client);
      if (request) {
        await recordCancellation(request.actor, request.before, order, client);
      }
    },
    { retries: 2 },
  );
}
