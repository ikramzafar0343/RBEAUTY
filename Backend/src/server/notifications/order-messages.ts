import { formatAddress } from "@/constants/address";
import { brandName } from "@/constants/brand";
import { formatMoney } from "@/constants/commerce";
import { orderPaymentText, PAYMENT_METHODS } from "@/constants/order-status";
import {
  formatSupportPhoneDisplay,
  SUPPORT_CONTACTS,
  SUPPORT_EMAIL,
  supportWhatsAppUrlFromPhone,
  toWhatsAppDigits,
} from "@/constants/site";
import type { LineCustomization } from "@/schemas/order";
import type { OrderItemRecord, OrderRecord } from "@/types/order";

function formatCustomization(customization: LineCustomization | null | undefined): string | null {
  if (!customization?.name) {
    return null;
  }
  const bits = [`Name: ${customization.name}`];
  if (customization.color) {
    bits.push(`Color: ${customization.color}`);
  }
  if (customization.logoUrl) {
    bits.push("Logo attached");
  }
  if (customization.notes) {
    bits.push(`Notes: ${customization.notes}`);
  }
  return bits.join(" · ");
}

function formatOrderItemLine(item: OrderItemRecord, prefix = "• "): string {
  const options = [item.color, item.size].filter(Boolean).join(", ");
  const line = `${prefix}${item.name}${options ? ` (${options})` : ""} × ${item.quantity}`;
  const custom = formatCustomization(item.customization);
  return custom ? `${line}\n  ${custom}` : line;
}

export function shopWhatsAppDigits(): string {
  const primary = SUPPORT_CONTACTS[0];
  if (!primary) {
    throw new Error("SUPPORT_CONTACTS must define the shop WhatsApp number");
  }
  return primary.digits;
}

export function orderItemLines(order: OrderRecord, prefix?: string): string {
  return order.items.map((item) => formatOrderItemLine(item, prefix)).join("\n");
}

function totalLine(order: OrderRecord): string {
  return `Total: ${formatMoney(order.total, order.currency)}`;
}

function shopPaymentLabel(order: OrderRecord): string {
  return order.paymentMethod === PAYMENT_METHODS.ONLINE ? "card" : "cash on delivery";
}

/** How to reach the shop: the saved phone if there is one, always the email address. */
export function contactLine(supportPhone: string | null): string {
  const phone = formatSupportPhoneDisplay(supportPhone);
  return phone ? `Questions? Call or WhatsApp ${phone}, or email ${SUPPORT_EMAIL}.` : `Questions? Email ${SUPPORT_EMAIL}.`;
}

export function customerOrderMessage(order: OrderRecord, supportPhone: string | null): string {
  return [
    `Hi ${order.customer},`,
    ``,
    `Thank you for shopping with ${brandName}.`,
    `We received your order ${order.orderNumber}.`,
    ``,
    orderItemLines(order),
    ``,
    totalLine(order),
    `Payment: ${orderPaymentText(order)}`,
    `Deliver to: ${formatAddress(order.shipping)}`,
    ``,
    `We will call or WhatsApp you on ${order.phone} if we need anything.`,
    contactLine(supportPhone),
    ``,
    `— ${brandName}`,
  ].join("\n");
}

/** One-tap link: opens WhatsApp on the shop phone with the customer confirmation ready to send. */
function customerWhatsAppSendUrl(order: OrderRecord, supportPhone: string | null): string | null {
  const digits = toWhatsAppDigits(order.phone);
  if (!digits) {
    return null;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(customerOrderMessage(order, supportPhone))}`;
}

export function shopOrderAlertEmail(order: OrderRecord, supportPhone: string | null): string {
  const sendUrl = customerWhatsAppSendUrl(order, supportPhone);
  return [
    `New order ${order.orderNumber} (${shopPaymentLabel(order)})`,
    ``,
    `Customer: ${order.customer}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    `Address: ${formatAddress(order.shipping)}`,
    ``,
    orderItemLines(order, ""),
    ``,
    totalLine(order),
    `Payment: ${orderPaymentText(order)}`,
    ``,
    sendUrl
      ? `Tap to WhatsApp the customer confirmation:\n${sendUrl}`
      : `Customer phone could not be converted for WhatsApp.`,
    ``,
    `Admin: open the order in /admin/orders/${order.orderNumber}`,
  ].join("\n");
}

export function businessOrderMessage(order: OrderRecord): string {
  return [
    `New ${brandName} order`,
    `Order: ${order.orderNumber}`,
    `Customer: ${order.customer}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    `Address: ${formatAddress(order.shipping)}`,
    ``,
    orderItemLines(order),
    ``,
    totalLine(order),
    `Payment: ${orderPaymentText(order)}`,
  ].join("\n");
}

export function orderEmailText(order: OrderRecord, appUrl: string, supportPhone: string | null): string {
  const whatsAppUrl = supportWhatsAppUrlFromPhone(supportPhone);
  return [
    `Hi ${order.customer},`,
    ``,
    `Thank you for your ${brandName} order ${order.orderNumber}.`,
    ``,
    orderItemLines(order, ""),
    ``,
    totalLine(order),
    `Payment: ${orderPaymentText(order)}`,
    `Deliver to: ${formatAddress(order.shipping)}`,
    ``,
    contactLine(supportPhone),
    ...(whatsAppUrl ? [`WhatsApp: ${whatsAppUrl}`] : []),
    ``,
    `Order status: ${appUrl.replace(/\/$/, "")}/orders/lookup`,
    `(use this email and order number)`,
    ``,
    `— ${brandName}`,
  ].join("\n");
}
