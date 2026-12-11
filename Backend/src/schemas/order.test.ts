import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PAYMENT_METHODS } from "@/constants/order-status";
import { checkoutSchema, idempotencyKeySchema } from "@/schemas/order";

const productId = "11111111-1111-4111-8111-111111111111";

function baseCheckout(overrides: Record<string, unknown> = {}) {
  return {
    email: "rider@example.com",
    phone: "03001234567",
    fullName: "Ali Khan",
    address: "12 MM Alam Road",
    city: "Lahore",
    postalCode: "54000",
    paymentMethod: PAYMENT_METHODS.COD,
    items: [{ productId, quantity: 1 }],
    ...overrides,
  };
}

describe("checkoutSchema", () => {
  it("accepts Pakistan COD checkout", () => {
    const parsed = checkoutSchema.safeParse(baseCheckout());
    assert.equal(parsed.success, true);
  });

  it("accepts card (online) and COD, rejects unknown payment methods", () => {
    assert.equal(checkoutSchema.safeParse(baseCheckout({ paymentMethod: PAYMENT_METHODS.ONLINE })).success, true);
    assert.equal(checkoutSchema.safeParse(baseCheckout({ paymentMethod: "bitcoin" })).success, false);
  });

  it("rejects invalid Pakistan postal codes", () => {
    const parsed = checkoutSchema.safeParse(baseCheckout({ postalCode: "NA" }));
    assert.equal(parsed.success, false);
  });

  it("accepts 5-digit Pakistan postal codes", () => {
    const parsed = checkoutSchema.safeParse(baseCheckout({ postalCode: "44000" }));
    assert.equal(parsed.success, true);
  });

  it("rejects XSS-like name characters via clean + refine", () => {
    const parsed = checkoutSchema.safeParse(baseCheckout({ fullName: "<script>alert(1)</script>" }));
    assert.equal(parsed.success, false);
  });

  it("requires at least one line item", () => {
    const parsed = checkoutSchema.safeParse(baseCheckout({ items: [] }));
    assert.equal(parsed.success, false);
  });

  it("enforces contract #9 limits (50 items, quantity 1-20, 40-char options)", () => {
    const line = { productId, quantity: 1 };
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: Array(50).fill(line) })).success, true);
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: Array(51).fill(line) })).success, false);
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: [{ productId, quantity: 20 }] })).success, true);
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: [{ productId, quantity: 21 }] })).success, false);
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: [{ productId, quantity: 0 }] })).success, false);
    const longSize = { productId, quantity: 1, size: "x".repeat(41) };
    assert.equal(checkoutSchema.safeParse(baseCheckout({ items: [longSize] })).success, false);
  });

  it("accepts only UUID idempotency keys", () => {
    assert.equal(idempotencyKeySchema.safeParse("6f1c1f0e-6a0b-4c8e-9f57-3b1d2f4a5c6d").success, true);
    assert.equal(idempotencyKeySchema.safeParse("a".repeat(64)).success, false);
    assert.equal(idempotencyKeySchema.safeParse("").success, false);
  });
});
