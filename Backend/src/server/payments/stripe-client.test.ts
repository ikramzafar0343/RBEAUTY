import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { stripeApi, StripeApiError } from "@/server/payments/stripe-client";

const realFetch = globalThis.fetch;

type SentRequest = { url: string; headers: Headers; form: URLSearchParams };

/** Replaces the network with one canned Stripe answer and records what was sent. */
function stubStripe(status: number, body: unknown): SentRequest[] {
  const sent: SentRequest[] = [];
  globalThis.fetch = async (input, init) => {
    sent.push({
      url: String(input),
      headers: new Headers(init?.headers),
      form: new URLSearchParams(typeof init?.body === "string" ? init.body : ""),
    });
    return new Response(JSON.stringify(body), { status });
  };
  return sent;
}

const input = { amountMinor: 350, currency: "USD", orderId: "order-1", orderNumber: "MSF-1", email: "buyer@example.com" };

describe("Stripe client", () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("creates a cards-only PaymentIntent without the removed payment_method_types parameter", async () => {
    const sent = stubStripe(200, { id: "pi_1" });
    await stripeApi.createPaymentIntent("test-key", input, "attempt-1");
    const [request] = sent;
    assert.ok(request);
    assert.equal(request.url, "https://api.stripe.com/v1/payment_intents");
    const names = [...request.form.keys()];
    assert.ok(!names.some((name) => name.startsWith("payment_method_types")));
    assert.deepEqual(
      names.filter((name) => name.startsWith("allowed_payment_method_types")),
      ["allowed_payment_method_types[0]"],
    );
    assert.equal(request.form.get("allowed_payment_method_types[0]"), "card");
    assert.equal(request.form.get("amount"), "350");
    assert.equal(request.form.get("currency"), "usd");
    assert.equal(request.form.get("metadata[order_id]"), "order-1");
    assert.equal(request.headers.get("idempotency-key"), "attempt-1");
  });

  it("pins the API version on reads and writes", async () => {
    const sent = stubStripe(200, { id: "x" });
    await stripeApi.retrieveAccount("test-key");
    await stripeApi.createPaymentIntent("test-key", input, "attempt-1");
    assert.deepEqual(
      sent.map((request) => request.headers.get("stripe-version")),
      ["2026-09-30.endive", "2026-09-30.endive"],
    );
  });

  it("reports a 400 as a StripeApiError with Stripe's code", async () => {
    stubStripe(400, { error: { message: "Not supported", type: "invalid_request_error", code: "payment_method_types_no_longer_supported" } });
    await assert.rejects(
      stripeApi.createPaymentIntent("test-key", input, "attempt-1"),
      (error: unknown) => error instanceof StripeApiError && error.code === "payment_method_types_no_longer_supported",
    );
  });
});
