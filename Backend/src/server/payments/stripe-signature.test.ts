import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";

import { verifyStripeSignature } from "@/server/payments/stripe-signature";

const secret = "whsec_test_secret";
const body = JSON.stringify({ id: "evt_1", type: "payment_intent.succeeded" });

function header(timestamp: number, payload = body, key = secret): string {
  return `t=${timestamp},v1=${createHmac("sha256", key).update(`${timestamp}.${payload}`).digest("hex")}`;
}

describe("Stripe webhook signature", () => {
  const now = 1_800_000_000;

  it("accepts a valid signature inside the tolerance", () => {
    assert.equal(verifyStripeSignature({ rawBody: body, header: header(now - 10), secret, nowSeconds: now }), true);
  });

  it("rejects a tampered body, wrong secret, old timestamp and missing header", () => {
    assert.equal(verifyStripeSignature({ rawBody: `${body} `, header: header(now), secret, nowSeconds: now }), false);
    assert.equal(verifyStripeSignature({ rawBody: body, header: header(now, body, "whsec_other"), secret, nowSeconds: now }), false);
    assert.equal(verifyStripeSignature({ rawBody: body, header: header(now - 301), secret, nowSeconds: now }), false);
    assert.equal(verifyStripeSignature({ rawBody: body, header: undefined, secret, nowSeconds: now }), false);
    assert.equal(verifyStripeSignature({ rawBody: body, header: "t=abc,v1=zz", secret, nowSeconds: now }), false);
  });

  it("accepts when any of several v1 signatures matches (secret rotation)", () => {
    const valid = header(now).split(",")[1] ?? "";
    const combined = `t=${now},v1=${"0".repeat(64)},${valid}`;
    assert.equal(verifyStripeSignature({ rawBody: body, header: combined, secret, nowSeconds: now }), true);
  });
});
