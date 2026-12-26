import { formatAddress } from "@/constants/address";
import { brandName } from "@/constants/brand";
import { formatMoney } from "@/constants/commerce";
import { heldPayment, ORDER_STATUS, type OrderStatus, PAYMENT_METHODS } from "@/constants/order-status";
import { getEnv } from "@/lib/env";
import { orderItemLines } from "@/server/notifications/order-messages";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";
import type { OrderRecord } from "@/types/order";

function customerEmail(order: OrderRecord, input: { key: string; subject: string; body: readonly string[] }): OutboxEntry {
  const env = getEnv();
  return {
    aggregateType: "sales_order",
    aggregateId: order.id,
    dedupeKey: input.key,
    topic: OUTBOX_TOPICS.EMAIL,
    payload: {
      to: order.email,
      subject: input.subject,
      text: [
        `Hi ${order.customer},`,
        ``,
        ...input.body,
        ``,
        `Order status: ${env.APP_URL.replace(/\/$/, "")}/orders/lookup (use this email and order number ${order.orderNumber})`,
        `Questions? Reply to this email.`,
        ``,
        brandName,
      ].join("\n"),
      replyTo: env.SUPPORT_EMAIL,
    },
  };
}

function trackingLines(order: OrderRecord): string[] {
  return [
    ...(order.trackingNumber ? [`Tracking number: ${order.trackingNumber}`] : []),
    ...(order.trackingUrl ? [`Follow the parcel: ${order.trackingUrl}`] : []),
  ];
}

/** Identifies the tracking details in an email, so saving the same details again sends nothing. */
function trackingKey(order: OrderRecord): string {
  return `order:${order.id}:tracking:${order.trackingNumber ?? order.trackingUrl ?? ""}`;
}

/** What a customer reads about the money when the shop cancels the order. */
function cancelledPaymentLine(order: OrderRecord, refundAmount: number): string {
  if (order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
    return "You do not have to pay anything.";
  }
  if (refundAmount > 0) {
    return `We are refunding ${formatMoney(refundAmount, order.currency)} to your card. You will get another email when the refund is sent.`;
  }
  return heldPayment(order) > 0
    ? "If you have a question about your payment, reply to this email."
    : "Your card was not charged for this order.";
}

/** One email per status change made by the shop. The key makes a repeated change send nothing. */
export function orderStatusEmail(order: OrderRecord, status: OrderStatus, refundAmount = 0): OutboxEntry[] {
  const key = `order:${order.id}:${status}`;
  const number = order.orderNumber;
  switch (status) {
    case ORDER_STATUS.PROCESSING:
      return [customerEmail(order, { key, subject: `We are preparing your order ${number}`, body: [`Your order ${number} is confirmed and we are getting it ready.`, ``, orderItemLines(order, "")] })];
    case ORDER_STATUS.SHIPPED:
      return [
        customerEmail(order, {
          key,
          subject: `Your order ${number} has shipped`,
          body: [`Your order ${number} is on its way to ${formatAddress(order.shipping)}.`, ...trackingLines(order), ``, orderItemLines(order, "")],
        }),
      ];
    case ORDER_STATUS.DELIVERED:
      return [customerEmail(order, { key, subject: `Your order ${number} was delivered`, body: [`Your order ${number} was delivered. Thank you for shopping with ${brandName}.`] })];
    case ORDER_STATUS.CANCELLED:
      return [customerEmail(order, { key, subject: `Your order ${number} was cancelled`, body: [`Your order ${number} was cancelled.`, cancelledPaymentLine(order, refundAmount)] })];
    default:
      return [];
  }
}

/** Tracking details added or corrected after the parcel left. */
export function trackingEmail(before: OrderRecord, order: OrderRecord): OutboxEntry[] {
  const changed = trackingKey(before) !== trackingKey(order);
  if (order.status !== ORDER_STATUS.SHIPPED || !changed || trackingLines(order).length === 0) {
    return [];
  }
  return [
    customerEmail(order, {
      key: trackingKey(order),
      subject: `Tracking for your order ${order.orderNumber}`,
      body: [`You can now follow your order ${order.orderNumber}.`, ...trackingLines(order)],
    }),
  ];
}

export function refundSentEmail(order: OrderRecord, refund: { id: string; amount: number }): OutboxEntry {
  return customerEmail(order, {
    key: `refund:${refund.id}:sent`,
    subject: `Refund for your order ${order.orderNumber}`,
    body: [
      `We refunded ${formatMoney(refund.amount, order.currency)} for your order ${order.orderNumber} to the card you paid with.`,
      `Your bank decides when it shows on your statement.`,
    ],
  });
}
