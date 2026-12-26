import type { PoolClient } from "pg";

import { minorToDecimal } from "@/constants/money";
import type { LineCustomization } from "@/schemas/order";
import { query } from "@/server/database/query";
import { ORDER_COLUMNS, type OrderSqlRow } from "@/server/database/repositories/order/order.mapper";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import type { OrderRecord } from "@/types/order";

/** One order line; `priceMinor` is the locked unit price in minor units. */
export type OrderItemWrite = {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  priceMinor: number;
  imageUrl: string | null;
  customization: LineCustomization | null;
};

/** All money fields are integer minor units; converted to numeric(12,2) only here. */
export type OrderWrite = {
  orderNumber: string;
  accountId: string | null;
  customer: string;
  email: string;
  phone: string;
  address: string;
  address2: string | null;
  city: string;
  state: string;
  postalCode: string;
  paymentMethod: string;
  status: string;
  /** "not_required" for COD, "awaiting_payment" for a card order until Stripe confirms it. */
  paymentStatus: string;
  items: readonly OrderItemWrite[];
  subtotalMinor: number;
  shippingFeeMinor: number;
  taxAmountMinor: number;
  taxRate: number;
  taxLabel: string;
  currency: string;
  totalMinor: number;
  discountAmountMinor: number;
  promoCode: string | null;
  notes: string | null;
};

const ITEM_COLUMNS = 11;

/** Write side of the order feature. Every method runs on the caller's transaction client. */
export class OrderRepository {
  /** Returns null when the order number is already taken (caller retries with a new number). */
  async insert(input: OrderWrite, client: PoolClient): Promise<OrderRecord | null> {
    const inserted = await query<{ id: string }>(
      `INSERT INTO sales_order (
         order_number, account_id, customer, email, phone, shipping_address, shipping_city,
         shipping_postal_code, payment_method, status, subtotal, shipping_fee, tax_amount,
         tax_rate, tax_label, currency, total, notes, discount_amount, promo_code, payment_status,
         shipping_address2, shipping_state
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (order_number) WHERE deleted_at IS NULL DO NOTHING
       RETURNING id`,
      [
        input.orderNumber,
        input.accountId,
        input.customer,
        input.email,
        input.phone,
        input.address,
        input.city,
        input.postalCode,
        input.paymentMethod,
        input.status,
        minorToDecimal(input.subtotalMinor),
        minorToDecimal(input.shippingFeeMinor),
        minorToDecimal(input.taxAmountMinor),
        input.taxRate,
        input.taxLabel,
        input.currency,
        minorToDecimal(input.totalMinor),
        input.notes,
        minorToDecimal(input.discountAmountMinor),
        input.promoCode,
        input.paymentStatus,
        input.address2,
        input.state,
      ],
      client,
    );
    const orderId = inserted.rows[0]?.id;
    if (!orderId) {
      return null;
    }
    const values: unknown[] = [];
    const placeholders = input.items.map((item, index) => {
      const offset = index * ITEM_COLUMNS;
      values.push(
        orderId,
        item.productId,
        item.name,
        item.sku,
        item.quantity,
        item.size,
        item.color,
        item.colorHex,
        minorToDecimal(item.priceMinor),
        item.imageUrl,
        item.customization ? JSON.stringify(item.customization) : null,
      );
      const slots = Array.from({ length: ITEM_COLUMNS }, (_, slot) => `$${offset + slot + 1}`);
      slots[ITEM_COLUMNS - 1] = `${slots[ITEM_COLUMNS - 1]}::jsonb`;
      return `(${slots.join(",")})`;
    });
    await query(
      `INSERT INTO sales_order_item (
         sales_order_id, product_id, name, sku, quantity, size, color, color_hex, price, image_url, customization
       ) VALUES ${placeholders.join(", ")}`,
      values,
      client,
    );
    const created = await orderQueries.findById(orderId, client);
    if (!created) {
      throw new Error("Order insert could not be reloaded");
    }
    return created;
  }

  async updateStatus(id: string, status: string, cancelledAt: Date | null, client: PoolClient): Promise<OrderRecord> {
    const result = await query<OrderSqlRow>(
      `UPDATE sales_order SET status = $2, cancelled_at = $3, version = version + 1
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING ${ORDER_COLUMNS}`,
      [id, status, cancelledAt],
      client,
    );
    return this.reloadUpdated(result.rows, client);
  }

  async updateTracking(
    id: string,
    trackingNumber: string | null,
    trackingUrl: string | null,
    client: PoolClient,
  ): Promise<OrderRecord> {
    const result = await query<OrderSqlRow>(
      `UPDATE sales_order SET tracking_number = $2, tracking_url = $3, version = version + 1
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING ${ORDER_COLUMNS}`,
      [id, trackingNumber, trackingUrl],
      client,
    );
    return this.reloadUpdated(result.rows, client);
  }

  async softDelete(id: string, client: PoolClient): Promise<boolean> {
    const result = await query(
      `UPDATE sales_order SET deleted_at = NOW(), version = version + 1 WHERE id = $1 AND deleted_at IS NULL`,
      [id],
      client,
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Brings a deleted order back because its money needs a decision. An order that never left the shop
   * returns as cancelled (its stock was released when it was deleted). Null when it is not deleted.
   */
  async restoreDeleted(id: string, client: PoolClient): Promise<OrderRecord | null> {
    const result = await query<OrderSqlRow>(
      `UPDATE sales_order SET deleted_at = NULL, version = version + 1,
         status = CASE WHEN status IN ('shipped', 'delivered') THEN status ELSE 'cancelled' END,
         cancelled_at = CASE WHEN status IN ('shipped', 'delivered') THEN cancelled_at ELSE coalesce(cancelled_at, now()) END
       WHERE id = $1 AND deleted_at IS NOT NULL
       RETURNING ${ORDER_COLUMNS}`,
      [id],
      client,
    );
    return result.rows.length > 0 ? this.reloadUpdated(result.rows, client) : null;
  }

  private async reloadUpdated(rows: OrderSqlRow[], client: PoolClient): Promise<OrderRecord> {
    const [order] = await orderQueries.attachItems(rows, client);
    if (!order) {
      throw new Error("Locked order row disappeared during update");
    }
    return order;
  }
}

export const orderRepository = new OrderRepository();
