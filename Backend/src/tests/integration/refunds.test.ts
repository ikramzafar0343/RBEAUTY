import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { refundService } from "@/server/services/payments/refund.service";
import { countEmails, FakeStripe, insertTestActor, orderState, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { countRows, expectAppError, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

const refundOf = (amount: number, requestKey: string = randomUUID()) => ({ amount, reason: "Damaged", requestKey });

async function age(interval: string): Promise<void> {
  await pool.query("UPDATE payment_refund SET updated_at = now() - $1::interval, created_at = now() - $1::interval", [interval]);
}

describe("refunds (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    await insertTestActor();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("refunds once per request key and emails the customer once", async () => {
    const { order } = await paidCardOrder(stripe);
    const request = refundOf(5);
    const first = await refundService.create(TEST_ACTOR, order.id, request);
    const again = await refundService.create(TEST_ACTOR, order.id, request);
    assert.deepEqual([first.status, again.id], ["succeeded", first.id]);
    assert.equal((await orderState(order.id)).refunded, "5.00");
    assert.equal(await countEmails("Refund for your order"), 1);
    await expectAppError(() => refundService.create(TEST_ACTOR, order.id, refundOf(6, request.requestKey)), ERROR_CODES.IDEMPOTENCY_KEY_REUSED);
  });

  it("reports a refused refund as an error, also when the same request is repeated", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "refused";
    const request = refundOf(5);
    for (const attempt of [1, 2]) {
      const error = await expectAppError(() => refundService.create(TEST_ACTOR, order.id, request), ERROR_CODES.VALIDATION_FAILED);
      assert.match(error.fields[0]?.message ?? "", /Insufficient funds/, `attempt ${attempt}`);
    }
    assert.equal((await orderState(order.id)).refunded, "0.00");
    assert.equal((await refundService.list(order.id))[0]?.status, "failed");
    stripe.refund = "succeeded";
    assert.equal((await refundService.create(TEST_ACTOR, order.id, refundOf(5))).status, "succeeded");
  });

  it("settles a refund whose answer was lost without refunding twice", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "lost";
    assert.equal((await refundService.create(TEST_ACTOR, order.id, refundOf(5))).status, "pending");
    assert.deepEqual(await refundService.reconcilePending(), { checked: 0 }, "a fresh request is left alone");
    stripe.refund = "succeeded";
    await age("3 minutes");
    assert.deepEqual(await refundService.reconcilePending(), { checked: 1 });
    assert.equal((await orderState(order.id)).refunded, "5.00");
    assert.equal(stripe.refunds.size, 1);
    assert.equal(stripe.calls.filter((call) => call === "POST /refunds").length, 1);
  });

  it("asks again with the same key when Stripe never got the request", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "unreachable";
    const refund = await refundService.create(TEST_ACTOR, order.id, refundOf(5));
    stripe.refund = "succeeded";
    await age("3 minutes");
    await refundService.reconcilePending();
    assert.deepEqual([...stripe.refunds.keys()], [refund.id]);
    assert.equal((await orderState(order.id)).refunded, "5.00");
  });

  it("ends a refund Stripe does not know after its key expired, and tells the owner", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "unreachable";
    await refundService.create(TEST_ACTOR, order.id, refundOf(5));
    await age("25 hours");
    stripe.refund = "succeeded";
    await refundService.reconcilePending();
    const [refund] = await refundService.list(order.id);
    assert.deepEqual([refund?.status, stripe.refunds.size], ["failed", 0]);
    assert.equal(await countEmails("refund failed"), 1);
  });

  it("keeps a refund pending while Stripe is unreachable", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "unreachable";
    await refundService.create(TEST_ACTOR, order.id, refundOf(5));
    await age("25 hours");
    stripe.offline = true;
    await refundService.reconcilePending();
    assert.equal(await countRows("SELECT COUNT(*) FROM payment_refund WHERE status = 'pending'"), 1);
  });

  it("never reserves more than was paid", async () => {
    const { order } = await paidCardOrder(stripe);
    const paid = Number((await orderState(order.id)).paid);
    const results = await Promise.allSettled([1, 2, 3].map(() => refundService.create(TEST_ACTOR, order.id, refundOf(paid))));
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal((await orderState(order.id)).payment_status, "refunded");
  });
});
