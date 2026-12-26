import type { PoolClient } from "pg";

import { ORDER_STATUS, ORDER_STATUS_TRANSITIONS, type OrderStatus } from "@/constants/order-status";
import { ADMIN_ROLES, type Role } from "@/constants/roles";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { orderRepository } from "@/server/database/repositories/order/order.repository";
import { findOrdersForExport, type OrderFilters } from "@/server/database/repositories/order/order.search";
import { productRepository } from "@/server/database/repositories/product/product.repository";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import type { OrderRecord } from "@/types/order";

/** Stock was taken at checkout and is still in the warehouse for these statuses. */
const STOCK_HELD_STATUSES: readonly string[] = [ORDER_STATUS.PENDING, ORDER_STATUS.PROCESSING];

/** Rows per CSV export; keeps the response well under the BFF's 5 MB limit. */
export const ORDER_EXPORT_LIMIT = 5000;

function orderAuditSummary(order: OrderRecord): Record<string, unknown> {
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

export class OrderService {
  async getCommerceSettings() {
    return storefrontService.getPublished();
  }

  async listMine(userId: string, page = 1, limit = 20, cursor?: string) {
    return orderQueries.findPage({ page, limit, cursor, accountId: userId });
  }

  async listAdmin(page: number, limit: number, filters: OrderFilters, cursor?: string) {
    return orderQueries.findPage({ page, limit, cursor, filters });
  }

  /** Up to ORDER_EXPORT_LIMIT matching orders; `truncated` tells the caller to narrow the filters. */
  async exportAdmin(filters: OrderFilters) {
    const rows = await findOrdersForExport(filters, ORDER_EXPORT_LIMIT + 1);
    return { orders: rows.slice(0, ORDER_EXPORT_LIMIT), truncated: rows.length > ORDER_EXPORT_LIMIT, limit: ORDER_EXPORT_LIMIT };
  }

  async getByOrderNumber(orderNumber: string, user: { id: string; role: Role } | null) {
    const order =
      user && ADMIN_ROLES.includes(user.role)
        ? await orderQueries.findByOrderNumberUnscoped(orderNumber)
        : user
          ? await orderQueries.findByOrderNumber(orderNumber, user.id)
          : null;
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    return order;
  }

  async lookupGuest(orderNumber: string, email: string): Promise<OrderRecord> {
    const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    return order;
  }

  async summarize() {
    return orderQueries.summarize();
  }

  async updateTracking(actor: AuditActor, id: string, trackingNumber: string, trackingUrl: string) {
    return withTransaction(async (client) => {
      const before = await lockOrder(id, client);
      const updated = await orderRepository.updateTracking(id, trackingNumber.trim() || null, trackingUrl.trim() || null, client);
      await adminAuditRepository.record(
        { actor, action: "order.tracking_updated", entityType: "order", entityId: id, before: orderAuditSummary(before), after: orderAuditSummary(updated) },
        client,
      );
      return updated;
    });
  }

  /**
   * Guarded state transition: the status is re-read under FOR UPDATE, so concurrent requests
   * serialise and a cancel releases stock exactly once. Repeating the current status is a no-op.
   * Cancelling a shipped order does not restock (the goods have left the warehouse).
   */
  async updateStatus(actor: AuditActor, id: string, status: OrderStatus): Promise<OrderRecord> {
    return withTransaction(async (client) => {
      const order = await lockOrder(id, client);
      const current = order.status as OrderStatus;
      if (current === status) {
        return order;
      }
      if (!ORDER_STATUS_TRANSITIONS[current].includes(status)) {
        throw domainErrors.invalidTransition(current, status);
      }
      const cancelling = status === ORDER_STATUS.CANCELLED;
      if (cancelling && STOCK_HELD_STATUSES.includes(current)) {
        await releaseOrderStock(order, client);
      }
      const updated = await orderRepository.updateStatus(id, status, cancelling ? new Date() : null, client);
      await adminAuditRepository.record(
        { actor, action: "order.status_changed", entityType: "order", entityId: id, before: orderAuditSummary(order), after: orderAuditSummary(updated) },
        client,
      );
      return updated;
    });
  }

  /** Soft delete (DELETE_ORDERS permission). Restocks only while the stock is still held. */
  async remove(actor: AuditActor, id: string): Promise<void> {
    await withTransaction(async (client) => {
      const order = await lockOrder(id, client);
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
