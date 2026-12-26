import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { orderSchema } from "@/lib/api/schemas";

describe("orderSchema", () => {
  it("reads an order saved before the store asked for state and apartment", () => {
    const order = orderSchema.parse({
      id: "1", _id: "1", orderNumber: "RB-1", userId: null, customer: "Ana", email: "a@example.com", phone: "+1 301-555-0123",
      shipping: { address: "1 Elm St", city: "Austin", postalCode: "78701" },
      paymentMethod: "online", status: "pending", items: [], subtotal: 1, shippingFee: 0, taxAmount: 0, taxRate: 0,
      taxLabel: "Tax", currency: "USD", total: 1, discountAmount: 0, promoCode: null, trackingNumber: null, trackingUrl: null,
      notes: null, cancelledAt: null, cancellationReason: null, version: 1, createdAt: "x", updatedAt: "x",
    });
    assert.deepEqual([order.shipping.address2, order.shipping.state], [null, null]);
  });
});
