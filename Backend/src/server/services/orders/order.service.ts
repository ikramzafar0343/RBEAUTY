import type { PoolClient } from "pg";

import { majorToMinor, minorToMajor } from "@/constants/money";
import { deleteBlockReason, fulfilmentBlockReason, ORDER_STATUS, ORDER_STATUS_TRANSITIONS, type OrderStatus } from "@/constants/order-status";
import { ADMIN_ROLES, type Role } from "@/constants/roles";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { findOrdersForExport, type OrderFilters } from "@/server/database/repositories/order/order.search";
import { summarizeOrders } from "@/server/database/repositories/order/order-summary.queries";
import { outboxRepository } from "@/server/database/repositories/outbox/outbox.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { refundRepository } from "@/server/database/repositories/payment/refund.repository";
import { productRepository } from "@/server/database/repositories/product/product.repository";
import { orderStatusEmail, trackingEmail } from "@/server/notifications/order-status-emails";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import type { OrderRecord } from "@/types/order";

/** Stock was taken at checkout and is still in the warehouse for these statuses. */
export const STOCK_HELD_STATUSES: readonly string[] = [ORDER_STATUS.PENDING, ORDER_STATUS.PROCESSING];

/** Rows per CSV export; keeps the response well under the BFF's 5 MB limit. */
export const ORDER_EXPORT_LIMIT = 5000;

export function orderAuditSummary(order: OrderRecord): Record<string, unknown> {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    total: order.total,
    trackingNumber: order.trackingNumber,
    version: order.version,
  };
}

/** Returns an order's units to stock, in ascending product-id order (same lock order as checkout). */
export async function releaseOrderStock(order: OrderRecord, client: PoolClient): Promise<void> {
  const quantities = new Map<string, number>();
  for (const item of order.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  for (const productId of [...quantities.keys()].sort()) {
    await productRepository.releaseStock(productId, quantities.get(productId) ?? 0, client);
  }
}

async function lockOrder(id: string, client: PoolClient): Promise<OrderRecord> {
  const order = await orderQueries.findById(id, client, { forUpdate: true });
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  return order;
}

/** Adds money Stripe received for another amount than the order total (shown to admins only). */
async function withUnmatchedPayments(orders: readonly OrderRecord[]): Promise<OrderRecord[]> {
  const held = await paymentRepository.unsettledMismatches(orders.map((order) => order.id));
  return orders.map((order) => {
    const amount = held.get(order.id);
    return amount === undefined ? order : { ...order, unmatchedPayment: minorToMajor(amount) };
  });
}

export class OrderService {
  async getCommerceSettings() {
    return storefrontService.getPublished();
  }

  async listMine(userId: string, page = 1, limit = 20, cursor?: string) {
    return orderQueries.findPage({ page, limit, cursor, accountId: userId });
  }

  async listAdmin(page: number, limit: number, filters: OrderFilters, cursor?: string) {
    const result = await orderQueries.findPage({ page, limit, cursor, filters });
    return { ...result, orders: await withUnmatchedPayments(result.orders) };
  }

  /** Up to ORDER_EXPORT_LIMIT matching orders; `truncated` tells the caller to narrow the filters. */
  async exportAdmin(filters: OrderFilters) {
    const rows = await findOrdersForExport(filters, ORDER_EXPORT_LIMIT + 1);
    return { orders: rows.slice(0, ORDER_EXPORT_LIMIT), truncated: rows.length > ORDER_EXPORT_LIMIT, limit: ORDER_EXPORT_LIMIT };
  }

  async getByOrderNumber(orderNumber: string, user: { id: string; role: Role } | null) {
    const isAdmin = user !== null && ADMIN_ROLES.includes(user.role);
    const order = isAdmin
      ? await orderQueries.findByOrderNumberUnscoped(orderNumber)
      : user
        ? await orderQueries.findByOrderNumber(orderNumber, user.id)
        : null;
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    return isAdmin ? ((await withUnmatchedPayments([order]))[0] ?? order) : order;
  }

  async lookupGuest(orderNumber: string, email: string): Promise<OrderRecord> {
    const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    return order;
  }

  /** `days` null = all time. */
  async summarize(days: number | null = null) {
    const { currency } = await storefrontService.getPublished();
    return summarizeOrders(days, currency);
  }

  async updateTracking(actor: AuditActor, id: string, trackingNumber: string, trackingUrl: string) {
    return withTransaction(async (client) => {
      const before = await lockOrder(id, client);
      const updated = await orderRepository.updateTracking(id, trackingNumber.trim() || null, trackingUrl.trim() || null, client);
      await adminAuditRepository.record(
        { actor, action: "order.tracking_updated", entityType: "order", entityId: id, before: orderAuditSummary(before), after: orderAuditSummary(updated) },
        client,
      );
      await outboxRepository.enqueue(trackingEmail(before, updated, await storefrontService.getSupportPhone(client)), client);
      return updated;
    });
  }

  /**
   * Guarded step forward: the status is re-read under FOR UPDATE, so concurrent requests serialise.
   * Repeating the current status is a no-op. A card order moves only while its payment is held;
   * cancelling is orderCancelService's job.
   */
  async updateStatus(actor: AuditActor, id: string, status: Exclude<OrderStatus, "cancelled">): Promise<OrderRecord> {
    return withTransaction(async (client) => {
      const order = await lockOrder(id, client);
      const current = order.status as OrderStatus;
      if (current === status) {
        return order;
      }
      if (!ORDER_STATUS_TRANSITIONS[current].includes(status)) {
        throw domainErrors.invalidTransition(current, status);
      }
      const reserved = await refundRepository.reservedMinor(id, client);
      const blocked = fulfilmentBlockReason(order, status, minorToMajor(majorToMinor(order.amountPaid) - reserved));
      if (blocked) {
        throw AppError.conflict(blocked);
      }
      const updated = await orderRepository.updateStatus(id, status, null, client);
      await adminAuditRepository.record(
        { actor, action: "order.status_changed", entityType: "order", entityId: id, before: orderAuditSummary(order), after: orderAuditSummary(updated) },
        client,
      );
      await outboxRepository.enqueue(orderStatusEmail(updated, status, { supportPhone: await storefrontService.getSupportPhone(client) }), client);
      return updated;
    });
  }

  /**
   * Soft delete (DELETE_ORDERS permission). Restocks only while the stock is still held. Refused while
   * the order can still be paid or holds money, so a payment is never hidden.
   */
  async remove(actor: AuditActor, id: string): Promise<void> {
    await withTransaction(async (client) => {
      const order = await lockOrder(id, client);
      const mismatched = await paymentRepository.unsettledMismatches([id], client);
      const blocked =
        mismatched.size > 0
          ? "Stripe received a different amount for this order. Refund that payment in the Stripe Dashboard first."
          : (await refundRepository.hasPending(id, client))
            ? "A refund of this order is still waiting for Stripe. Try again when it is finished."
            : deleteBlockReason(order);
      if (blocked) {
        throw AppError.conflict(blocked);
      }
      if (STOCK_HELD_STATUSES.includes(order.status)) {
        await releaseOrderStock(order, client);
      }
      if (!(await orderRepository.softDelete(id, client))) {
        throw AppError.notFound("Order not found");
      }
      await adminAuditRepository.record(
        { actor, action: "order.deleted", entityType: "order", entityId: id, before: orderAuditSummary(order), after: null },
        client,
      );
    });
  }
}

export const orderService = new OrderService();
