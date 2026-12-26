import { decimalToMinor, minorToMajor } from "@/constants/money";
import { parseLineCustomization } from "@/schemas/order";
import type { OrderItemRecord, OrderRecord } from "@/types/order";

export type OrderSqlRow = {
  id: string;
  order_number: string;
  account_id: string | null;
  customer: string;
  email: string;
  phone: string;
  shipping_address: string;
  shipping_address2: string | null;
  shipping_city: string;
  shipping_state: string | null;
  shipping_postal_code: string;
  payment_method: string;
  status: string;
  payment_status: string;
  amount_paid: string;
  amount_refunded: string;
  subtotal: string;
  shipping_fee: string;
  tax_amount: string;
  tax_rate: string;
  tax_label: string;
  currency: string;
  total: string;
  discount_amount: string;
  promo_code: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  notes: string | null;
  cancelled_at: Date | null;
  cancellation_reason: string | null;
  version: number;
  created_at: Date;
  created_at_key: string;
  updated_at: Date;
};

export type OrderItemSqlRow = {
  sales_order_id: string;
  product_id: string;
  name: string;
  sku: string;
  quantity: number;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  price: string;
  image_url: string | null;
  customization: unknown;
};

export const ORDER_COLUMNS = `id, order_number, account_id, customer, email, phone, shipping_address, shipping_address2, shipping_city,
  shipping_state, shipping_postal_code, payment_method, status, payment_status, amount_paid, amount_refunded, subtotal, shipping_fee, tax_amount, tax_rate, tax_label, currency, total,
  discount_amount, promo_code, tracking_number, tracking_url, notes, cancelled_at, cancellation_reason, version,
  created_at, created_at::text AS created_at_key, updated_at`;

export const ORDER_ITEM_COLUMNS = `sales_order_id, product_id, name, sku, quantity, size, color, color_hex, price,
  image_url, customization`;

/** numeric(12,2) → exact major-unit number for the JSON DTO. */
function money(value: string): number {
  return minorToMajor(decimalToMinor(value));
}

export function toOrderItem(row: OrderItemSqlRow): OrderItemRecord {
  return {
    productId: row.product_id,
    name: row.name,
    sku: row.sku,
    quantity: Number(row.quantity),
    size: row.size,
    color: row.color,
    colorHex: row.color_hex,
    price: money(row.price),
    imageUrl: row.image_url,
    customization: parseLineCustomization(row.customization),
  };
}

export function toOrder(row: OrderSqlRow, items: readonly OrderItemRecord[]): OrderRecord {
  return {
    id: row.id,
    _id: row.id,
    orderNumber: row.order_number,
    userId: row.account_id,
    customer: row.customer,
    email: row.email,
    phone: row.phone,
    shipping: {
      address: row.shipping_address,
      address2: row.shipping_address2,
      city: row.shipping_city,
      state: row.shipping_state,
      postalCode: row.shipping_postal_code,
    },
    paymentMethod: row.payment_method,
    status: row.status,
    paymentStatus: row.payment_status,
    amountPaid: money(row.amount_paid),
    amountRefunded: money(row.amount_refunded),
    items,
    subtotal: money(row.subtotal),
    shippingFee: money(row.shipping_fee),
    taxAmount: money(row.tax_amount),
    taxRate: Number(row.tax_rate),
    taxLabel: row.tax_label,
    currency: row.currency,
    total: money(row.total),
    discountAmount: money(row.discount_amount),
    promoCode: row.promo_code,
    trackingNumber: row.tracking_number,
    trackingUrl: row.tracking_url,
    notes: row.notes,
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    cancellationReason: row.cancellation_reason,
    version: Number(row.version),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
