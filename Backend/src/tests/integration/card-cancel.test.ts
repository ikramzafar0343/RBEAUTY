import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { sealSecret } from "@/lib/secret-box";
import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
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

const EMAIL = "card@example.com";

/** Stands in for Stripe's HTTP API with one PaymentIntent; records what the store sent. */
function fakeStripe(options: { onCancel?: "succeeds" | "customer_paid_first" | "times_out" | "busy" } = {}) {
  const calls: string[] = [];
  let intent: Record<string, unknown> = {};
  mock.method(globalThis, "fetch", async (url: string | URL, init: RequestInit = {}) => {
    const path = new URL(url).pathname.replace("/v1", "");
    calls.push(`${init.method} ${path.replace(/pi_\w+/, "pi")}`);
    if (path === "/payment_intents") {
      const form = new URLSearchParams(String(init.body));
      intent = {
        id: `pi_${randomUUID().replace(/-/g, "")}`,
        object: "payment_intent",
        amount: Number(form.get("amount")),
        amount_received: 0,
        currency: form.get("currency"),
        status: "requires_payment_method",
        client_secret: "secret",
        metadata: { order_id: form.get("metadata[order_id]") },
      };
    } else if (path.endsWith("/cancel")) {
      if (options.onCancel === "times_out") {
        throw new Error("socket hang up");
      }
      if (options.onCancel === "busy") {
        return Response.json({ error: { type: "idempotency_error", message: "In use" } }, { status: 409 });
      }
      if (options.onCancel === "customer_paid_first") {
        intent = { ...intent, status: "succeeded", amount_received: intent.amount };
        return Response.json({ error: { type: "invalid_request_error", code: "payment_intent_unexpected_state", message: "Already succeeded" } }, { status: 400 });
      }
      intent = { ...intent, status: "canceled" };
    }
    return Response.json(intent);
  });
  return { calls, decline: () => { intent = { ...intent, last_payment_error: { message: "Your card was declined." } }; } };
}

async function placeCardOrder() {
  await enableCardPayments();
  await pool.query("UPDATE payment_settings SET stripe_secret_key_enc = $1 WHERE id = 1", [sealSecret("sk_test_integration0000")]);
  const productId = await insertProduct({ stock: 5 });
  const { order } = await checkout(checkoutInput([{ productId, quantity: 2 }], EMAIL, "online"), null, randomUUID());
  return { order, productId };
}

describe("leaving the card step (real PostgreSQL)", () => {
  beforeEach(resetData);
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("cancels at Stripe, then the order, and returns the stock and the items", async () => {
    const { calls } = fakeStripe();
    const { order, productId } = await placeCardOrder();
    await cardPaymentService.session(order.orderNumber, EMAIL);
    assert.equal(await productStock(productId), 3);

    const cancelled = await cardPaymentService.cancel(order.orderNumber, EMAIL);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(cancelled.paymentStatus, "canceled");
    assert.equal(cancelled.items[0]?.quantity, 2);
    assert.equal(await productStock(productId), 5);
    assert.ok(calls.includes("POST /payment_intents/pi/cancel"));
  });

  it("returns the stock once when the button is clicked twice", async () => {
    fakeStripe();
    const { order, productId } = await placeCardOrder();
    await cardPaymentService.session(order.orderNumber, EMAIL);
    const both = await Promise.all([1, 2].map(() => cardPaymentService.cancel(order.orderNumber, EMAIL)));
    assert.deepEqual(both.map((result) => result.paymentStatus), ["canceled", "canceled"]);
    assert.equal((await cardPaymentService.cancel(order.orderNumber, EMAIL)).paymentStatus, "canceled");
    assert.equal(await productStock(productId), 5);
  });

  it("keeps the order when the customer's payment went through first", async () => {
    fakeStripe({ onCancel: "customer_paid_first" });
    const { order, productId } = await placeCardOrder();
    await cardPaymentService.session(order.orderNumber, EMAIL);
    const result = await cardPaymentService.cancel(order.orderNumber, EMAIL);
    assert.equal(result.paymentStatus, "paid");
    assert.notEqual(result.status, "cancelled");
    assert.equal(await productStock(productId), 3);
  });

  for (const onCancel of ["times_out", "busy"] as const) it(`changes nothing and can be retried when Stripe ${onCancel === "busy" ? "is busy" : "does not answer"}`, async () => {
    fakeStripe({ onCancel });
    const { order, productId } = await placeCardOrder();
    await cardPaymentService.session(order.orderNumber, EMAIL);
    await expectAppError(() => cardPaymentService.cancel(order.orderNumber, EMAIL), ERROR_CODES.SERVICE_UNAVAILABLE);
    assert.equal(await productStock(productId), 3);
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order WHERE payment_status = 'awaiting_payment'"), 1);
  });

  it("expires an order whose card was declined, and one failing attempt does not block it", async () => {
    const stripe = fakeStripe();
    const { order: broken } = await placeCardOrder();
    await pool.query("UPDATE payment_attempt SET provider_intent_id = 'pi_broken', created_at = now() - interval '2 hours' WHERE sales_order_id = $1", [broken.id]);
    const { order, productId } = await placeCardOrder();
    await cardPaymentService.session(order.orderNumber, EMAIL);
    stripe.decline();
    const answer = globalThis.fetch;
    mock.method(globalThis, "fetch", async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes("pi_broken")) {
        throw new Error("socket hang up");
      }
      return answer(url, init);
    });
    await pool.query("UPDATE payment_attempt SET status = 'failed', last_error = 'Your card was declined.' WHERE sales_order_id = $1", [order.id]);
    await pool.query("UPDATE payment_attempt SET expires_at = now() - interval '1 minute'");
    assert.deepEqual(await cardPaymentService.reconcileOpenAttempts(), { checked: 2, canceled: 1 });
    assert.equal(await productStock(productId), 5);
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order WHERE payment_status = 'canceled'"), 1);
  });

  it("refuses another email and cash-on-delivery orders", async () => {
    const { calls } = fakeStripe();
    const { order, productId } = await placeCardOrder();
    await expectAppError(() => cardPaymentService.cancel(order.orderNumber, "other@example.com"), ERROR_CODES.NOT_FOUND);
    const { order: cod } = await checkout(checkoutInput([{ productId, quantity: 1 }], EMAIL), null, randomUUID());
    await expectAppError(() => cardPaymentService.cancel(cod.orderNumber, EMAIL), ERROR_CODES.NOT_FOUND);
    assert.equal(calls.length, 0);
  });
});
