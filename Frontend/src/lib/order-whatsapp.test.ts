import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { customerWhatsAppSendUrl } from "@/lib/order-whatsapp";
import type { OrderRecord } from "@/types/order";

const order = {
  orderNumber: "RB-1001",
  customer: "Dana Smith",
  phone: "(301) 555-0123",
  items: [{ name: "Barber Cape", quantity: 2, size: "L", color: "Black", customization: null }],
  total: 21,
  currency: "USD",
  status: "pending",
  paymentMethod: "online",
  paymentStatus: "paid",
  trackingNumber: "1Z999",
  trackingUrl: null,
} as unknown as OrderRecord;

function sent(input: OrderRecord): { path: string; text: string } {
  const url = new URL(customerWhatsAppSendUrl(input) ?? "");
  return { path: url.pathname, text: url.searchParams.get("text") ?? "" };
}

describe("customer WhatsApp message", () => {
  it("states the real payment and item options, to the US number", () => {
    const { path, text } = sent(order);
    assert.equal(path, "/13015550123");
    assert.match(text, /^Hi Dana Smith,/);
    assert.match(text, /Barber Cape \(Black, L\) × 2/);
    assert.match(text, /Payment: Paid by card/);
    assert.doesNotMatch(text, /cash on delivery|Assalam|Pakistan \(|working days|1Z999/i);
  });

  it("follows the order status", () => {
    assert.match(sent({ ...order, status: "shipped" }).text, /on its way\.\nTracking: 1Z999/);
    assert.match(sent({ ...order, status: "cancelled" }).text, /was cancelled/);
  });
});
