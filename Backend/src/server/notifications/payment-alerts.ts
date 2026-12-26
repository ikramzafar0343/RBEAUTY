import { brandName } from "@/constants/brand";
import { formatMoney } from "@/constants/commerce";
import { getEnv } from "@/lib/env";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";

type AlertOrder = { readonly id: string; readonly orderNumber: string; readonly currency: string };

/** Email to the shop about money that needs a decision; `key` keeps repeated Stripe events to one email. */
function ownerAlert(order: AlertOrder, input: { key: string; subject: string; lines: readonly string[] }): OutboxEntry {
  const env = getEnv();
  return {
    aggregateType: "sales_order",
    aggregateId: order.id,
    dedupeKey: `alert:${input.key}`,
    topic: OUTBOX_TOPICS.EMAIL,
    payload: {
      to: env.SUPPORT_EMAIL,
      subject: `${brandName} payment alert: ${input.subject}`,
      text: [...input.lines, ``, `Order: ${env.APP_URL.replace(/\/$/, "")}/admin/orders/${order.orderNumber}`].join("\n"),
      replyTo: null,
    },
  };
}

export const paymentAlerts = {
  paidAfterCancel(order: AlertOrder, intentId: string, amount: number): OutboxEntry {
    return ownerAlert(order, {
      key: `${intentId}:paid_after_cancel`,
      subject: `payment for cancelled order ${order.orderNumber}`,
      lines: [
        `The customer paid ${formatMoney(amount, order.currency)} for order ${order.orderNumber}, which is cancelled.`,
        `Open the order and refund the payment.`,
      ],
    });
  },

  /** A payment made by this store's checkout whose order no longer exists here. */
  unknownOrder(orderId: string, intentId: string, amount: number, currency: string): OutboxEntry {
    const env = getEnv();
    return {
      aggregateType: "sales_order",
      aggregateId: orderId,
      dedupeKey: `alert:${intentId}:unknown_order`,
      topic: OUTBOX_TOPICS.EMAIL,
      payload: {
        to: env.SUPPORT_EMAIL,
        subject: `${brandName} payment alert: payment without an order`,
        text: `Stripe received ${formatMoney(amount, currency)} (payment ${intentId}), but its order is not in the store. Find the payment in the Stripe Dashboard and refund it or contact the customer.`,
        replyTo: null,
      },
    };
  },

  paymentNotFound(order: AlertOrder, intentId: string): OutboxEntry {
    return ownerAlert(order, {
      key: `${intentId}:not_found`,
      subject: `payment not found for order ${order.orderNumber}`,
      lines: [
        `The saved Stripe key can't find payment ${intentId} of order ${order.orderNumber}. We could not check whether it was paid.`,
        `The order was cancelled and its stock returned. The store looks for the payment again for 7 days, and after every change of the Stripe key.`,
        `If you changed the Stripe account, look for this payment in the old account too. If it was paid, refund it there or contact the customer.`,
      ],
    });
  },

  refundUnchecked(order: AlertOrder, refundId: string, amount: number, reason: string): OutboxEntry {
    return ownerAlert(order, {
      key: `${refundId}:unchecked`,
      subject: `refund needs checking for order ${order.orderNumber}`,
      lines: [
        `The store can't find out whether the refund of ${formatMoney(amount, order.currency)} for order ${order.orderNumber} was made. Reason: ${reason}`,
        `Look for it in the Stripe Dashboard of the account that took the payment. The store keeps trying.`,
      ],
    });
  },

  mismatch(order: AlertOrder & { total: number }, intentId: string, received: string): OutboxEntry {
    return ownerAlert(order, {
      key: `${intentId}:mismatch`,
      subject: `wrong amount for order ${order.orderNumber}`,
      lines: [
        `Stripe received ${received} for order ${order.orderNumber}, but its total is ${formatMoney(order.total, order.currency)}.`,
        `The order is not marked as paid. Refund payment ${intentId} in the Stripe Dashboard.`,
      ],
    });
  },

  refundedInStripe(order: AlertOrder, refundId: string, amount: number): OutboxEntry {
    return ownerAlert(order, {
      key: `${refundId}:external`,
      subject: `refund made in Stripe for order ${order.orderNumber}`,
      lines: [`${formatMoney(amount, order.currency)} was refunded in the Stripe Dashboard for order ${order.orderNumber}. The order now shows it.`],
    });
  },

  refundFailed(order: AlertOrder, refundId: string, amount: number, reason: string): OutboxEntry {
    return ownerAlert(order, {
      key: `${refundId}:failed`,
      subject: `refund failed for order ${order.orderNumber}`,
      lines: [`The refund of ${formatMoney(amount, order.currency)} for order ${order.orderNumber} did not go through: ${reason}`, `The customer did not get this money. Refund it again from the order.`],
    });
  },

  disputeOpened(order: AlertOrder, disputeId: string, amount: number, reason: string): OutboxEntry {
    return ownerAlert(order, {
      key: `${disputeId}:opened`,
      subject: `order ${order.orderNumber} is disputed`,
      lines: [
        `The customer disputed ${formatMoney(amount, order.currency)} for order ${order.orderNumber} with their bank (${reason.replace(/_/g, " ")}).`,
        `Send your evidence in the Stripe Dashboard before the deadline shown there.`,
      ],
    });
  },

  disputeClosed(order: AlertOrder, disputeId: string, amount: number, lost: boolean): OutboxEntry {
    return ownerAlert(order, {
      key: `${disputeId}:closed`,
      subject: `dispute closed for order ${order.orderNumber}`,
      lines: [
        lost
          ? `The bank decided for the customer: ${formatMoney(amount, order.currency)} of order ${order.orderNumber} went back to them.`
          : `The dispute for order ${order.orderNumber} is closed and you keep the payment.`,
      ],
    });
  },
};
