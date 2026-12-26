import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SUPPORT_PHONE, SUPPORT_PHONE_DIGITS } from "@/constants/site";
import { businessOrderMessage, customerOrderMessage, orderEmailText, shopOrderAlertEmail } from "@/server/notifications/order-messages";
import type { OrderRecord } from "@/types/order";

const order = {
  id: "1",
  orderNumber: "RB-1001",
  customer: "Dana Smith",
  email: "dana@example.com",
  phone: "3015550123",
  shipping: { address: "12 Main St", city: "Germantown", state: "MD", postalCode: "20874" },
  paymentMethod: "online",
  paymentStatus: "paid",
  status: "pending",
  items: [{ productId: "p", name: "Barber Cape", sku: "S", quantity: 2, size: "L", color: "Black", price: 10, customization: null }],
  total: 21,
  currency: "USD",
} as unknown as OrderRecord;

const allTexts = (input: OrderRecord) => [
  customerOrderMessage(input, null),
  orderEmailText(input, "https://shop.example.com", null),
  businessOrderMessage(input),
  shopOrderAlertEmail(input, null),
];

describe("order messages", () => {
  it("never calls a card order cash on delivery and promises no delivery time", () => {
    for (const text of allTexts(order)) {
      assert.match(text, /Payment: Paid by card/);
      assert.match(text, /Barber Cape \(Black, L\) × 2/);
      assert.doesNotMatch(text, /cash on delivery|\bCOD\b|working days|Assalam/i);
    }
    assert.match(businessOrderMessage(order), /Address: 12 Main St, Germantown, MD 20874/);
    assert.match(customerOrderMessage(order, null), /^Hi Dana Smith,/);
    for (const text of allTexts({ ...order, shipping: { ...order.shipping, address2: "Apt 4" } })) {
      assert.match(text, /12 Main St, Apt 4, Germantown, MD 20874/);
    }
    assert.match(orderEmailText(order, "https://shop.example.com", null), /Germantown, MD 20874/);
  });

  it("says cash on delivery for cash orders", () => {
    for (const text of allTexts({ ...order, paymentMethod: "cod", paymentStatus: "not_required" })) {
      assert.match(text, /Payment: Cash on delivery/);
    }
  });

  it("names the saved shop number, the default when none was ever saved, and no number when it was cleared", () => {
    const texts = (phone: string | null) => [customerOrderMessage(order, phone), orderEmailText(order, "https://shop.example.com", phone), decodeURIComponent(shopOrderAlertEmail(order, phone))];
    for (const text of texts("(301) 555-0199")) {
      assert.match(text, /\+1 301 555 0199/);
      assert.doesNotMatch(text, new RegExp(SUPPORT_PHONE_DIGITS));
    }
    assert.match(orderEmailText(order, "https://shop.example.com", "(301) 555-0199"), /wa\.me\/13015550199/);
    for (const text of texts(null)) {
      assert.ok(text.includes(SUPPORT_PHONE));
    }
    for (const text of texts("")) {
      assert.match(text, /Questions\? Email /);
      assert.doesNotMatch(text, /WhatsApp:? *(null|,|or\b|\(\))|\(\)/);
      assert.ok(!text.includes(SUPPORT_PHONE));
    }
  });
});
