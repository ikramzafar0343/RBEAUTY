import Link from "next/link";

import { CmsImage } from "@/components/media/cms-image";
import { formatOrderDate, ORDER_STATUS, ORDER_STATUS_LABELS, type OrderStatus } from "@/constants/order-status";
import { formatMoney } from "@/constants/storefront";
import type { OrderRecord } from "@/types/order";

const STEPS: readonly OrderStatus[] = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.SHIPPED,
  ORDER_STATUS.DELIVERED,
];

const STEP_LABELS: Record<OrderStatus, string> = {
  pending: "Placed",
  processing: "Preparing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function statusLabel(status: string): string {
  return ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
}

export function OrderStatusBadge({ status }: { status: string }) {
  return <span className={`account-status account-status--${status}`}>{statusLabel(status)}</span>;
}

/** Placed → Preparing → Shipped → Delivered, or a cancelled notice. */
export function OrderProgress({ status }: { status: string }) {
  if (status === ORDER_STATUS.CANCELLED) {
    return <p className="account-progress-cancelled">This order was cancelled.</p>;
  }
  const current = Math.max(0, STEPS.indexOf(status as OrderStatus));
  return (
    <ol className="account-progress" aria-label={`Order status: ${statusLabel(status)}`}>
      {STEPS.map((step, index) => (
        <li
          key={step}
          className="account-progress-step"
          data-state={index < current ? "done" : index === current ? "current" : "todo"}
          aria-current={index === current ? "step" : undefined}
        >
          <span className="account-progress-dot" aria-hidden="true" />
          <span className="account-progress-label">{STEP_LABELS[step]}</span>
        </li>
      ))}
    </ol>
  );
}

function itemCount(order: OrderRecord): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function OrderRow({ order }: { order: OrderRecord }) {
  const images = order.items.flatMap((item) => (item.imageUrl ? [item.imageUrl] : [])).slice(0, 3);
  const count = itemCount(order);
  return (
    <li>
      <Link href={`/account/orders/${encodeURIComponent(order.orderNumber)}`} className="account-order-row">
        <span className="account-order-thumbs" aria-hidden="true">
          {images.length > 0 ? (
            images.map((src, index) => (
              <span key={`${src}-${index}`} className="account-order-thumb">
                <CmsImage src={src} alt="" fill sizes="48px" className="object-cover" />
              </span>
            ))
          ) : (
            <span className="account-order-thumb account-order-thumb--empty" />
          )}
        </span>
        <span className="account-order-main">
          <span className="account-order-number">{order.orderNumber}</span>
          <span className="account-order-meta">
            {formatOrderDate(order.createdAt)} · {count} {count === 1 ? "item" : "items"}
          </span>
        </span>
        <OrderStatusBadge status={order.status} />
        <span className="account-order-total">{formatMoney(order.total, order.currency)}</span>
      </Link>
    </li>
  );
}
