import { formatAddress } from "@/constants/address";
import { brandName } from "@/constants/brand";
import { formatMoney } from "@/constants/commerce";
import { ORDER_STATUS, type OrderStatus, PAYMENT_METHODS } from "@/constants/order-status";
import { formatSupportPhoneDisplay } from "@/constants/site";
import { sha256Hex } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { orderItemLines } from "@/server/notifications/order-messages";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";
import type { OrderRecord } from "@/types/order";

function customerEmail(order: OrderRecord, supportPhone: string | null, input: { key: string; subject: string; body: readonly string[] }): OutboxEntry {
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
        `Questions? Reply to this email, or call or WhatsApp ${formatSupportPhoneDisplay(supportPhone)}.`,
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

/** What a customer reads about the money when the shop cancels the order. Promises no refund: Stripe may refuse it. */
function cancelledPaymentLine(order: OrderRecord, payment: "unknown" | "mismatched" | undefined): string {
  if (order.paymentMethod !== PAYMENT_METHODS.ONLINE) {
    return "You do not have to pay anything.";
  }
  if (payment === "unknown") {
    return "If you see a charge for this order on your card, reply to this email.";
  }
  return order.amountPaid > 0 || payment === "mismatched"
    ? "If a refund is sent to your card, you will get another email. If you have a question about your payment, reply to this email."
    : "Your card was not charged for this order.";
}

/** One email per status change made by the shop. The key makes a repeated change send nothing. */
export function orderStatusEmail(
  order: OrderRecord,
  status: OrderStatus,
  /** `payment` of a cancelled order: `unknown` could not be looked up, `mismatched` is a charge of another amount. */
  options: { supportPhone: string | null; payment?: "unknown" | "mismatched" | undefined },
): OutboxEntry[] {
  const { supportPhone } = options;
  const key = `order:${order.id}:${status}`;
  const number = order.orderNumber;
  switch (status) {
    case ORDER_STATUS.PROCESSING:
      return [customerEmail(order, supportPhone, { key, subject: `We are preparing your order ${number}`, body: [`Your order ${number} is confirmed and we are getting it ready.`, ``, orderItemLines(order, "")] })];
    case ORDER_STATUS.SHIPPED:
      return [
        customerEmail(order, supportPhone, {
          key,
          subject: `Your order ${number} has shipped`,
          body: [`Your order ${number} is on its way to ${formatAddress(order.shipping)}.`, ...trackingLines(order), ``, orderItemLines(order, "")],
        }),
      ];
    case ORDER_STATUS.DELIVERED:
      return [customerEmail(order, supportPhone, { key, subject: `Your order ${number} was delivered`, body: [`Your order ${number} was delivered. Thank you for shopping with ${brandName}.`] })];
    case ORDER_STATUS.CANCELLED:
      return [customerEmail(order, supportPhone, { key, subject: `Your order ${number} was cancelled`, body: [`Your order ${number} was cancelled.`, cancelledPaymentLine(order, options.payment)] })];
    default:
      return [];
  }
}

/**
 * Tracking details added or corrected after the parcel left. The caller compares under the order lock;
 * the key holds the order version, so going back to earlier details is a new email.
 */
export function trackingEmail(before: OrderRecord, order: OrderRecord, supportPhone: string | null): OutboxEntry[] {
  const changed = before.trackingNumber !== order.trackingNumber || before.trackingUrl !== order.trackingUrl;
  if (order.status !== ORDER_STATUS.SHIPPED || !changed || trackingLines(order).length === 0) {
    return [];
  }
  return [
    customerEmail(order, supportPhone, {
      key: `order:${order.id}:tracking:v${order.version}:${sha256Hex(`${order.trackingNumber ?? ""}\n${order.trackingUrl ?? ""}`)}`,
      subject: `Tracking for your order ${order.orderNumber}`,
      body: [`You can now follow your order ${order.orderNumber}.`, ...trackingLines(order)],
    }),
  ];
}

export function refundSentEmail(order: OrderRecord, refund: { id: string; amount: number }, supportPhone: string | null): OutboxEntry {
  return customerEmail(order, supportPhone, {
    key: `refund:${refund.id}:sent`,
    subject: `Refund for your order ${order.orderNumber}`,
    body: [
      `We refunded ${formatMoney(refund.amount, order.currency)} for your order ${order.orderNumber} to the card you paid with.`,
      `Your bank decides when it shows on your statement.`,
    ],
  });
}
