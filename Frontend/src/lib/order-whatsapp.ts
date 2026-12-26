import { brandName } from "@/constants/brand";
import { ORDER_STATUS, orderPaymentText } from "@/constants/order-status";
import { formatSupportPhoneDisplay, SUPPORT_EMAIL, toWhatsAppDigits } from "@/constants/site";
import { formatMoney } from "@/constants/storefront";
import type { OrderItemRecord, OrderRecord } from "@/types/order";

type OrderWhatsAppInput = Pick<
  OrderRecord,
  "orderNumber" | "customer" | "phone" | "items" | "total" | "currency" | "status" | "paymentMethod" | "paymentStatus" | "trackingNumber" | "trackingUrl"
> & { supportPhone?: string };

function itemLine(item: OrderItemRecord): string {
  const options = [item.color, item.size].filter(Boolean).join(", ");
  const base = `• ${item.name}${options ? ` (${options})` : ""} × ${item.quantity}`;
  const custom = item.customization;
  if (!custom?.name) {
    return base;
  }
  const bits = [
    `Name: ${custom.name}`,
    ...(custom.color ? [`Color: ${custom.color}`] : []),
    ...(custom.logoUrl ? ["Logo attached"] : []),
    ...(custom.notes ? [`Notes: ${custom.notes}`] : []),
  ];
  return `${base}\n  ${bits.join(" · ")}`;
}

function statusLine({ orderNumber, status }: OrderWhatsAppInput): string {
  switch (status) {
    case ORDER_STATUS.PROCESSING:
      return `Your order ${orderNumber} is confirmed and we are getting it ready.`;
    case ORDER_STATUS.SHIPPED:
      return `Your order ${orderNumber} is on its way.`;
    case ORDER_STATUS.DELIVERED:
      return `Your order ${orderNumber} was delivered.`;
    case ORDER_STATUS.CANCELLED:
      return `Your order ${orderNumber} was cancelled.`;
    default:
      return `We received your order ${orderNumber}.`;
  }
}

/** Message for the customer that matches the order's current status and payment. */
export function customerOrderWhatsAppMessage(order: OrderWhatsAppInput): string {
  const tracking = order.status === ORDER_STATUS.SHIPPED ? [order.trackingNumber, order.trackingUrl].filter(Boolean).join(" ") : "";
  const shopPhone = formatSupportPhoneDisplay(order.supportPhone);
  return [
    `Hi ${order.customer},`,
    ``,
    `Thank you for shopping with ${brandName}.`,
    statusLine(order),
    ...(tracking ? [`Tracking: ${tracking}`] : []),
    ``,
    ...order.items.map(itemLine),
    ``,
    `Total: ${formatMoney(order.total, order.currency)}`,
    `Payment: ${orderPaymentText(order)}`,
    ``,
    shopPhone ? `Questions? WhatsApp us on ${shopPhone} or email ${SUPPORT_EMAIL}.` : `Questions? Email ${SUPPORT_EMAIL}.`,
    ``,
    `— ${brandName}`,
  ].join("\n");
}

/** Opens YOUR WhatsApp with this message ready to send to the customer (one tap). */
export function customerWhatsAppSendUrl(order: OrderWhatsAppInput): string | null {
  const digits = toWhatsAppDigits(order.phone);
  if (!digits) {
    return null;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(customerOrderWhatsAppMessage(order))}`;
}
