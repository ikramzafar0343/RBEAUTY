import { brandName } from "@/constants/brand";
import { formatMoney } from "@/constants/commerce";
import {
  formatSupportContactsLine,
  formatSupportPhoneDisplay,
  SUPPORT_CONTACTS,
  SUPPORT_EMAIL,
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
  const size = item.size ? ` (${item.size})` : "";
  const line = `${prefix}${item.name} × ${item.quantity}${size}`;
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

export function customerOrderMessage(order: OrderRecord): string {
  const lines = order.items.map((item) => formatOrderItemLine(item)).join("\n");
  return [
    `Assalam o Alaikum ${order.customer},`,
    ``,
    `Thank you for shopping with ${brandName}.`,
    `Your order ${order.orderNumber} is confirmed.`,
    ``,
    lines,
    ``,
    `Total: ${formatMoney(order.total, order.currency)}`,
    `Payment: Cash on delivery`,
    `Delivery: 3–5 working days`,
    ``,
    `We will call or WhatsApp you on ${order.phone} if we need anything.`,
    `Questions? Message us on WhatsApp ${formatSupportContactsLine()} or email ${SUPPORT_EMAIL}.`,
    ``,
    `— ${brandName}`,
  ].join("\n");
}

/** One-tap link: opens WhatsApp on the shop phone with the customer confirmation ready to send. */
function customerWhatsAppSendUrl(order: OrderRecord): string | null {
  const digits = toWhatsAppDigits(order.phone);
  if (!digits) {
    return null;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(customerOrderMessage(order))}`;
}

export function shopOrderAlertEmail(order: OrderRecord, supportPhone: string | null): string {
  const lines = order.items.map((item) => formatOrderItemLine(item, "")).join("\n");
  const sendUrl = customerWhatsAppSendUrl(order);
  const display = formatSupportPhoneDisplay(supportPhone);
  return [
    `New COD order ${order.orderNumber}`,
    ``,
    `Customer: ${order.customer}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    `Address: ${order.shipping.address}, ${order.shipping.city} ${order.shipping.postalCode}`,
    ``,
    lines,
    ``,
    `Total: ${formatMoney(order.total, order.currency)}`,
    ``,
    sendUrl
      ? `Tap to WhatsApp the customer confirmation from your phone (${display}):\n${sendUrl}`
      : `Customer phone could not be converted for WhatsApp.`,
    ``,
    `Admin: open the order in /admin/orders/${order.orderNumber}`,
  ].join("\n");
}

export function businessOrderMessage(order: OrderRecord): string {
  const lines = order.items.map((item) => formatOrderItemLine(item)).join("\n");
  return [
    `New ${brandName} order`,
    `Order: ${order.orderNumber}`,
    `Customer: ${order.customer}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    `Address: ${order.shipping.address}, ${order.shipping.city} ${order.shipping.postalCode}`,
    ``,
    lines,
    ``,
    `Total: ${formatMoney(order.total, order.currency)} (COD)`,
  ].join("\n");
}

export function orderEmailText(order: OrderRecord, appUrl: string): string {
  const lines = order.items.map((item) => formatOrderItemLine(item, "")).join("\n");
  return [
    `Assalam o Alaikum ${order.customer},`,
    ``,
    `Thank you for your ${brandName} order ${order.orderNumber}.`,
    ``,
    lines,
    ``,
    `Total: ${formatMoney(order.total, order.currency)}`,
    `Payment: Cash on delivery`,
    `We will deliver within 3–5 working days.`,
    ``,
    `Need help? Call or WhatsApp ${formatSupportContactsLine()}, or email ${SUPPORT_EMAIL}.`,
    `WhatsApp: https://wa.me/${shopWhatsAppDigits()}`,
    ``,
    `Track a guest order: ${appUrl.replace(/\/$/, "")}/orders/lookup`,
    `(use this email and order number)`,
    ``,
    `— ${brandName}`,
  ].join("\n");
}
