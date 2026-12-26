import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import type { StripePaymentIntent } from "@/server/payments/stripe-client";
import { checkout } from "@/server/services/orders/checkout.service";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import {
  checkoutInput,
  countRows,
  enableCardPayments,
  expectAppError,
  insertProduct,
  productStock,
  resetData,
} from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

function intent(orderId: string, overrides: Partial<StripePaymentIntent>): StripePaymentIntent {
  return {
    id: `pi_${randomUUID().replace(/-/g, "")}`,
    object: "payment_intent",
    amount: 0,
    amount_received: 0,
    currency: "usd",
    status: "requires_payment_method",
    client_secret: null,
    metadata: { order_id: orderId },
    ...overrides,
  };
}

async function placeCardOrder(stock = 5) {
  await enableCardPayments();
  const productId = await insertProduct({ stock });
  const { order } = await checkout(checkoutInput([{ productId, quantity: 2 }], "card@example.com", "online"), null, randomUUID());
  const attempt = await pool.query<{ amount_minor: string }>("SELECT amount_minor FROM payment_attempt WHERE sales_order_id = $1", [order.id]);
  return { order, productId, amountMinor: Number(attempt.rows[0]?.amount_minor) };
}

describe("card payments (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("rejects card checkout while card payments are off, and COD when COD is off", async () => {
    const productId = await insertProduct({ stock: 5 });
    await expectAppError(() => checkout(checkoutInput([{ productId, quantity: 1 }], "a@example.com", "online"), null, randomUUID()), ERROR_CODES.VALIDATION_FAILED);
    await enableCardPayments();
    await pool.query("UPDATE payment_settings SET cod_enabled = false WHERE id = 1");
    await expectAppError(() => checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID()), ERROR_CODES.VALIDATION_FAILED);
  });

  it("holds stock, sends no notification until paid, then marks paid exactly once", async () => {
    const { order, productId, amountMinor } = await placeCardOrder();
    assert.equal(order.paymentStatus, "awaiting_payment");
    assert.equal(await productStock(productId), 3);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), 0);

    const paid = intent(order.id, { status: "succeeded", amount: amountMinor, amount_received: amountMinor });
    await Promise.all([applyPaymentIntent(paid), applyPaymentIntent(paid), applyPaymentIntent(paid)]);
    const row = await pool.query<{ payment_status: string; amount_paid: string }>("SELECT payment_status, amount_paid FROM sales_order WHERE id = $1", [order.id]);
    assert.equal(row.rows[0]?.payment_status, "paid");
    const notifications = await countRows("SELECT COUNT(*) FROM outbox");
    assert.ok(notifications > 0);
    await applyPaymentIntent(paid);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), notifications, "a redelivered success enqueues nothing");
  });

  it("does not mark paid when Stripe's amount differs from the order", async () => {
    const { order, amountMinor } = await placeCardOrder();
    await applyPaymentIntent(intent(order.id, { status: "succeeded", amount: amountMinor - 1, amount_received: amountMinor - 1 }));
    const row = await pool.query<{ payment_status: string }>("SELECT payment_status FROM sales_order WHERE id = $1", [order.id]);
    assert.equal(row.rows[0]?.payment_status, "awaiting_payment");
  });

  it("cancels the order and returns stock exactly once when the PaymentIntent is canceled", async () => {
    const { order, productId } = await placeCardOrder();
    const canceled = intent(order.id, { status: "canceled" });
    await Promise.all([applyPaymentIntent(canceled), applyPaymentIntent(canceled)]);
    assert.equal(await productStock(productId), 5);
    const row = await pool.query<{ status: string; payment_status: string }>("SELECT status, payment_status FROM sales_order WHERE id = $1", [order.id]);
    assert.deepEqual(row.rows[0], { status: "cancelled", payment_status: "canceled" });
  });

  it("ignores PaymentIntents that are not this store's", async () => {
    await applyPaymentIntent(intent("", { status: "succeeded", amount: 100, amount_received: 100, metadata: {} }));
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), 0);
  });
});
