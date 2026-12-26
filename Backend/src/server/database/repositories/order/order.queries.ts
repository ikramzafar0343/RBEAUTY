import type { PoolClient } from "pg";

import { decodeCursor, encodeCursor, paginate } from "@/server/database/cursor";
import { query } from "@/server/database/query";
import {
  ORDER_COLUMNS,
  ORDER_ITEM_COLUMNS,
  type OrderItemSqlRow,
  type OrderSqlRow,
  toOrder,
  toOrderItem,
} from "@/server/database/repositories/order/order.mapper";
import { addOrderFilters, type OrderFilters } from "@/server/database/repositories/order/order.search";
import type { Pagination } from "@/types/api";
import type { OrderItemRecord, OrderRecord } from "@/types/order";

export type OrderSummary = {
  orders: number;
  revenue: number;
  aov: number;
  byStatus: Array<{ status: string; count: number }>;
  topSkus: Array<{ sku: string; name: string; units: number; revenue: number }>;
};

/** Read side of the order feature. */
export class OrderQueries {
  /** One batched item query per page (no N+1). */
  async attachItems(rows: OrderSqlRow[], client?: PoolClient): Promise<OrderRecord[]> {
    if (rows.length === 0) {
      return [];
    }
    const items = await query<OrderItemSqlRow>(
      `SELECT ${ORDER_ITEM_COLUMNS}
       FROM sales_order_item
       WHERE sales_order_id = ANY($1::uuid[])
       ORDER BY created_at ASC, id ASC`,
      [rows.map((row) => row.id)],
      client,
    );
    const byOrder = new Map<string, OrderItemRecord[]>();
    for (const item of items.rows) {
      const list = byOrder.get(item.sales_order_id) ?? [];
      list.push(toOrderItem(item));
      byOrder.set(item.sales_order_id, list);
    }
    return rows.map((row) => toOrder(row, byOrder.get(row.id) ?? []));
  }

  private async findOne(where: string, values: unknown[], client?: PoolClient, lock = false): Promise<OrderRecord | null> {
    const result = await query<OrderSqlRow>(
      `SELECT ${ORDER_COLUMNS} FROM sales_order WHERE deleted_at IS NULL AND ${where} ${lock ? "FOR UPDATE" : ""}`,
      values,
      client,
    );
    const [order] = await this.attachItems(result.rows, client);
    return order ?? null;
  }

  /** `forUpdate` locks the order row for a guarded state transition. */
  async findById(id: string, client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<OrderRecord | null> {
    return this.findOne("id = $1", [id], client, options.forUpdate ?? false);
  }

  async findByOrderNumber(orderNumber: string, accountId: string): Promise<OrderRecord | null> {
    return this.findOne("order_number = $1 AND account_id = $2", [orderNumber.toUpperCase(), accountId]);
  }

  async findByOrderNumberUnscoped(orderNumber: string): Promise<OrderRecord | null> {
    return this.findOne("order_number = $1", [orderNumber.toUpperCase()]);
  }

  async findByEmailAndNumber(orderNumber: string, email: string): Promise<OrderRecord | null> {
    return this.findOne("order_number = $1 AND lower(email) = lower($2)", [orderNumber.toUpperCase(), email.trim()]);
  }

  /**
   * Newest first. Page-number requests count the filtered rows; cursor requests use keyset
   * pagination on (created_at, id) — served by sales_order_active_created_idx — and skip COUNT(*).
   */
  async findPage(params: {
    page: number;
    limit: number;
    cursor?: string | undefined;
    accountId?: string | undefined;
    filters?: OrderFilters | undefined;
  }): Promise<{ orders: OrderRecord[]; pagination: Pagination }> {
    const limit = Math.min(Math.max(1, params.limit), 100);
    const page = Math.max(1, params.page);
    const values: unknown[] = [];
    const where = ["deleted_at IS NULL"];
    if (params.accountId) {
      values.push(params.accountId);
      where.push(`account_id = $${values.length}`);
    }
    addOrderFilters(params.filters ?? {}, where, values);
    const filterValues = [...values];
    const filterWhere = where.join(" AND ");
    if (params.cursor) {
      const decoded = decodeCursor(params.cursor);
      values.push(decoded.createdAtKey, decoded.id);
      where.push(`(created_at, id) < ($${values.length - 1}::timestamptz, $${values.length}::uuid)`);
    }
    values.push(limit + 1, params.cursor ? 0 : (page - 1) * limit);
    const result = await query<OrderSqlRow>(
      `SELECT ${ORDER_COLUMNS} FROM sales_order
       WHERE ${where.join(" AND ")}
       ORDER BY created_at DESC, id DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    let total: number | null = null;
    if (!params.cursor) {
      const count = await query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM sales_order WHERE ${filterWhere}`,
        filterValues,
      );
      total = Number(count.rows[0]?.total ?? 0);
    }
    const hasExtra = result.rows.length > limit;
    const pageRows = hasExtra ? result.rows.slice(0, limit) : result.rows;
    const orders = await this.attachItems(pageRows);
    const last = pageRows[pageRows.length - 1];
    const nextCursor = hasExtra && last ? encodeCursor(last.created_at_key, last.id) : null;
    return { orders, pagination: paginate(page, limit, total, nextCursor) };
  }

  async summarize(): Promise<OrderSummary> {
    const totals = await query<{ orders: string; revenue: string; aov: string }>(
      `SELECT COUNT(*)::text AS orders,
              COALESCE(SUM(total), 0)::text AS revenue,
              COALESCE(ROUND(AVG(total), 2), 0)::text AS aov
       FROM sales_order
       WHERE deleted_at IS NULL AND status <> 'cancelled'`,
    );
    const statusRows = await query<{ status: string; count: string }>(
      `SELECT status, COUNT(*)::text AS count
       FROM sales_order
       WHERE deleted_at IS NULL
       GROUP BY status
       ORDER BY COUNT(*) DESC`,
    );
    const skuRows = await query<{ sku: string; name: string; units: string; revenue: string }>(
      `SELECT i.sku, i.name, SUM(i.quantity)::text AS units, COALESCE(SUM(i.price * i.quantity), 0)::text AS revenue
       FROM sales_order_item i
       INNER JOIN sales_order o ON o.id = i.sales_order_id
       WHERE o.deleted_at IS NULL AND o.status <> 'cancelled'
       GROUP BY i.sku, i.name
       ORDER BY SUM(i.quantity) DESC
       LIMIT 8`,
    );
    const row = totals.rows[0];
    return {
      orders: Number(row?.orders ?? 0),
      revenue: Number(row?.revenue ?? 0),
      aov: Number(row?.aov ?? 0),
      byStatus: statusRows.rows.map((item) => ({ status: item.status, count: Number(item.count) })),
      topSkus: skuRows.rows.map((item) => ({
        sku: item.sku,
        name: item.name,
        units: Number(item.units),
        revenue: Number(item.revenue),
      })),
    };
  }
}

export const orderQueries = new OrderQueries();
