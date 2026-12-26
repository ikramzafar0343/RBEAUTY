import { PRODUCT_STATUS_LABELS, type ProductStatus } from "@/constants/catalog";
import { ORDER_STATUS_LABELS, type OrderStatus, type PaymentStatus, paymentStatusLabel } from "@/constants/order-status";
import type { OrderRecord } from "@/types/order";

import { Badge, type BadgeTone } from "./Badge";

const ORDER_TONES: Record<OrderStatus, BadgeTone> = {
  pending: "warning",
  processing: "info",
  shipped: "brand",
  delivered: "success",
  cancelled: "neutral",
};

const PAYMENT_TONES: Record<PaymentStatus, BadgeTone> = {
  not_required: "neutral",
  awaiting_payment: "warning",
  processing: "warning",
  paid: "success",
  partially_refunded: "info",
  refunded: "neutral",
  canceled: "neutral",
  disputed: "danger",
};

const PRODUCT_TONES: Record<ProductStatus, BadgeTone> = {
  published: "success",
  draft: "neutral",
  archived: "warning",
};

function isOrderStatus(value: string): value is OrderStatus {
  return Object.prototype.hasOwnProperty.call(ORDER_TONES, value);
}

function isProductStatus(value: string): value is ProductStatus {
  return Object.prototype.hasOwnProperty.call(PRODUCT_TONES, value);
}

export function OrderStatusBadge({ status }: { status: string }) {
  if (!isOrderStatus(status)) {
    return <Badge>{status}</Badge>;
  }
  return <Badge tone={ORDER_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

function isPaymentStatus(value: string): value is PaymentStatus {
  return Object.prototype.hasOwnProperty.call(PAYMENT_TONES, value);
}

/** Payment state of an order ("Cash on delivery" for cash orders). */
export function PaymentStatusBadge({ order }: { order: OrderRecord }) {
  const status = order.paymentStatus;
  return <Badge tone={isPaymentStatus(status) ? PAYMENT_TONES[status] : undefined}>{paymentStatusLabel(order)}</Badge>;
}

export function ProductStatusBadge({ status }: { status: string }) {
  if (!isProductStatus(status)) {
    return <Badge>{status}</Badge>;
  }
  return <Badge tone={PRODUCT_TONES[status]}>{PRODUCT_STATUS_LABELS[status]}</Badge>;
}

export function StockBadge({ stock, threshold }: { stock: number; threshold: number }) {
  if (stock <= 0) {
    return <Badge tone="danger">Out of stock</Badge>;
  }
  if (stock <= threshold) {
    return <Badge tone="warning">{stock} left</Badge>;
  }
  return (
    <span className="text-[13px] text-(--a-fg-2) tabular-nums">
      {stock} <span className="text-(--a-fg-3)">in stock</span>
    </span>
  );
}
