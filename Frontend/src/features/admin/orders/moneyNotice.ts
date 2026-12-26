import { formatMoney } from "@/constants/commerce";
import { heldPayment, ORDER_STATUS, PAYMENT_STATUS } from "@/constants/order-status";
import type { OrderRecord } from "@/types/order";

export type MoneyNotice = { readonly label: string; readonly text: string };

/** Card money on an order that needs a decision by the shop: a short label for lists and the full text. */
export function orderMoneyNotice(order: OrderRecord): MoneyNotice | null {
  if (order.unmatchedPayment) {
    return {
      label: "Wrong amount paid",
      text: `Stripe received ${formatMoney(order.unmatchedPayment, order.currency)}, but the order total is ${formatMoney(order.total, order.currency)}, so the order is not marked as paid. Refund that payment in the Stripe Dashboard; an unpaid order is then cancelled automatically.`,
    };
  }
  if (order.paymentStatus === PAYMENT_STATUS.DISPUTED) {
    return {
      label: "Disputed",
      text: "The customer disputed this payment with their bank. Send your evidence in the Stripe Dashboard before its deadline.",
    };
  }
  const held = heldPayment(order);
  if (order.status === ORDER_STATUS.CANCELLED && held > 0) {
    return {
      label: "Cancelled, still paid",
      text: `This order is cancelled, but you still hold ${formatMoney(held, order.currency)} of its card payment. Refund it below unless you agreed otherwise with the customer.`,
    };
  }
  return null;
}
