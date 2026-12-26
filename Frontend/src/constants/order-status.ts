export const ORDER_STATUS = {
  PENDING: "pending",
  PROCESSING: "processing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: [ORDER_STATUS.PROCESSING, ORDER_STATUS.CANCELLED],
  processing: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
  shipped: [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED],
  delivered: [],
  cancelled: [],
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const PAYMENT_METHODS = {
  COD: "cod",
  ONLINE: "online",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

/** Payment state of an order (sales_order.payment_status). COD orders stay `not_required`. */
export const PAYMENT_STATUS = {
  NOT_REQUIRED: "not_required",
  AWAITING_PAYMENT: "awaiting_payment",
  PROCESSING: "processing",
  PAID: "paid",
  PARTIALLY_REFUNDED: "partially_refunded",
  REFUNDED: "refunded",
  CANCELED: "canceled",
  DISPUTED: "disputed",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_required: "No card payment recorded",
  awaiting_payment: "Awaiting payment",
  processing: "Payment processing",
  paid: "Paid",
  partially_refunded: "Partially refunded",
  refunded: "Refunded",
  canceled: "Payment canceled",
  disputed: "Disputed",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  online: "Card (Stripe)",
};

type OrderPaymentState = { readonly paymentMethod: string; readonly paymentStatus: string };

/** Payment state in one short label. Old card orders from before Stripe have no payment on record. */
export function paymentStatusLabel(order: OrderPaymentState): string {
  if (order.paymentMethod === PAYMENT_METHODS.COD) {
    return PAYMENT_METHOD_LABELS.cod;
  }
  return PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus] ?? order.paymentStatus;
}

/** How an order is paid, in words for messages to customers and the shop. */
export function orderPaymentText(order: OrderPaymentState): string {
  if (order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
    return "Cash on delivery";
  }
  switch (order.paymentStatus) {
    case PAYMENT_STATUS.PAID:
    case PAYMENT_STATUS.DISPUTED:
      return "Paid by card";
    case PAYMENT_STATUS.PARTIALLY_REFUNDED:
      return "Paid by card, partly refunded";
    case PAYMENT_STATUS.REFUNDED:
      return "Card payment refunded";
    case PAYMENT_STATUS.CANCELED:
      return "Card payment canceled, nothing was charged";
    case PAYMENT_STATUS.PROCESSING:
      return "Card payment is being confirmed";
    case PAYMENT_STATUS.NOT_REQUIRED:
      return PAYMENT_STATUS_LABELS.not_required;
    default:
      return "Card payment not completed yet";
  }
}

/** A card payment that can still go through at Stripe. */
export function isPaymentOpen(order: OrderPaymentState): boolean {
  return (
    order.paymentMethod === PAYMENT_METHODS.ONLINE &&
    (order.paymentStatus === PAYMENT_STATUS.AWAITING_PAYMENT || order.paymentStatus === PAYMENT_STATUS.PROCESSING)
  );
}

const FULFILLABLE: readonly string[] = [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED];
const DELIVERABLE: readonly string[] = [...FULFILLABLE, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.DISPUTED];

/**
 * Why a card order may not move forward yet, or null. A parcel already on its way can still be marked
 * delivered after a refund or dispute. `afterRefunds` is the payment minus finished and waiting refunds.
 * Enforced by the API; the admin panel shows the same text.
 */
export function fulfilmentBlockReason(order: OrderPaymentState, target: OrderStatus, afterRefunds?: number): string | null {
  if (order.paymentMethod !== PAYMENT_METHODS.ONLINE || target === ORDER_STATUS.CANCELLED) {
    return null;
  }
  const allowed = target === ORDER_STATUS.DELIVERED ? DELIVERABLE : FULFILLABLE;
  if (allowed.includes(order.paymentStatus)) {
    return target !== ORDER_STATUS.DELIVERED && afterRefunds !== undefined && afterRefunds <= 0
      ? "A refund of the whole payment is waiting for Stripe, so this order can't be fulfilled now."
      : null;
  }
  switch (order.paymentStatus) {
    case PAYMENT_STATUS.REFUNDED:
      return "This order was refunded in full, so it can't be fulfilled.";
    case PAYMENT_STATUS.DISPUTED:
      return "The customer disputed this payment. Answer the dispute in Stripe before sending anything.";
    case PAYMENT_STATUS.CANCELED:
      return "The card payment was canceled, so this order can't be fulfilled. Cancel the order.";
    case PAYMENT_STATUS.NOT_REQUIRED:
      return "This order has no card payment on record, so it can't move forward. Check with the customer, or cancel it.";
    default:
      return "This card order is not paid yet. You can continue once the payment is confirmed.";
  }
}

type OrderMoney = OrderPaymentState & { readonly amountPaid: number; readonly amountRefunded: number };

/** Money received by card and not returned (major units). */
export function heldPayment(order: OrderMoney): number {
  return Math.max(0, Math.round((order.amountPaid - order.amountRefunded) * 100) / 100);
}

/** Why an order may not be deleted, or null: a deleted order must never hide money. */
export function deleteBlockReason(order: OrderMoney): string | null {
  if (order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
    return null;
  }
  if (isPaymentOpen(order)) {
    return "The customer can still pay this order. Cancel it first, then delete it.";
  }
  if (order.paymentStatus === PAYMENT_STATUS.DISPUTED) {
    return "This payment is disputed. The order can be deleted after the dispute is closed and refunded.";
  }
  return heldPayment(order) > 0 ? "This order holds a card payment. Refund it in full before you delete it." : null;
}
