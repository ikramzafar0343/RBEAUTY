import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { refundService } from "@/server/services/payments/refund.service";
import { countEmails, FakeStripe, insertTestActor, openCardOrder, orderState, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { checkoutInput, countRows, expectAppError, insertProduct, productStock, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

const AUDITED = "SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND action = 'order.status_changed'";

describe("admin order steps (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    await insertTestActor();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("does not move an unpaid card order forward, and does once it is paid", async () => {
    const { order } = await openCardOrder();
    const error = await expectAppError(() => orderService.updateStatus(TEST_ACTOR, order.id, "processing"), ERROR_CODES.CONFLICT);
    assert.match(error.message, /not paid yet/);
    const paid = await paidCardOrder(stripe);
    assert.equal((await orderService.updateStatus(TEST_ACTOR, paid.order.id, "processing")).status, "processing");
  });

  it("emails the customer once per step and once per tracking number", async () => {
    const productId = await insertProduct({ stock: 5 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID());
    for (const status of ["processing", "processing", "shipped", "shipped"] as const) {
      await orderService.updateStatus(TEST_ACTOR, order.id, status);
    }
    assert.equal(await countEmails("Tracking for"), 0);
    await orderService.updateTracking(TEST_ACTOR, order.id, "1Z999", "");
    await orderService.updateTracking(TEST_ACTOR, order.id, "1Z999", "");
    await orderService.updateStatus(TEST_ACTOR, order.id, "delivered");
    await orderService.updateTracking(TEST_ACTOR, order.id, "1Z000", "");
    const counts = await Promise.all(["preparing", "has shipped", "Tracking for", "was delivered"].map(countEmails));
    assert.deepEqual(counts, [1, 1, 1, 1]);
  });

  it("puts tracking saved before shipping in the shipped email only", async () => {
    const productId = await insertProduct({ stock: 5 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID());
    await orderService.updateStatus(TEST_ACTOR, order.id, "processing");
    await orderService.updateTracking(TEST_ACTOR, order.id, "1Z999", "https://example.com/1Z999");
    await orderService.updateStatus(TEST_ACTOR, order.id, "shipped");
    const shipped = await pool.query<{ text: string }>("SELECT payload->>'text' AS text FROM outbox WHERE payload->>'subject' LIKE '%has shipped'");
    assert.match(shipped.rows[0]?.text ?? "", /Tracking number: 1Z999\nFollow the parcel: https:\/\/example\.com\/1Z999/);
    assert.equal(await countEmails("Tracking for"), 0);
  });

  it("closes an unpaid payment at Stripe before cancelling the order", async () => {
    const { order, productId, intentId } = await openCardOrder();
    const cancelled = await orderCancelService.cancel(TEST_ACTOR, order.id);
    assert.deepEqual([cancelled.status, cancelled.paymentStatus, stripe.intents.get(intentId)?.status], ["cancelled", "canceled", "canceled"]);
    await orderCancelService.cancel(TEST_ACTOR, order.id);
    assert.equal(await productStock(productId), 5);
    assert.equal(await countRows(AUDITED, [order.id]), 1);
    assert.equal(await countEmails("was cancelled"), 1);
  });

  it("keeps the order when the customer has just paid", async () => {
    const { order, productId } = await openCardOrder();
    stripe.payBeforeCancel = true;
    const error = await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.CONFLICT);
    assert.match(error.message, /just paid/);
    const state = await orderState(order.id);
    assert.deepEqual([state.status, state.payment_status], ["pending", "paid"]);
    assert.equal(await productStock(productId), 3);
  });

  it("changes nothing when Stripe does not answer", async () => {
    const { order } = await openCardOrder();
    stripe.offline = true;
    await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.PAYMENT_PROVIDER);
    assert.deepEqual((await orderState(order.id)).status, "pending");
  });

  it("asks for a decision before cancelling a paid order, then refunds everything that is left", async () => {
    const { order, productId } = await paidCardOrder(stripe);
    const error = await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.CONFLICT);
    assert.match(error.message, /choose whether to refund/);
    await refundService.create(TEST_ACTOR, order.id, { amount: 5, reason: "", requestKey: randomUUID() });
    const results = await Promise.all([1, 2].map(() => orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true })));
    assert.equal(results.filter((result) => result.refund?.status === "succeeded").length, 1);
    const state = await orderState(order.id);
    assert.deepEqual([state.status, state.payment_status, state.refunded], ["cancelled", "refunded", state.paid]);
    assert.equal(await productStock(productId), 5);
    assert.equal(stripe.refunds.size, 2);
  });

  it("cancels but reports the failure when Stripe refuses the refund", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "refused";
    const result = await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true });
    assert.deepEqual([result.status, result.refund?.status], ["cancelled", "failed"]);
    assert.match(result.refund?.error ?? "", /Insufficient funds/);
    assert.deepEqual((await orderService.summarize()).paymentAlerts.map((alert) => alert.kind), ["cancelled_paid"]);
  });

  it("cancels without a refund only when told so", async () => {
    const { order } = await paidCardOrder(stripe);
    const result = await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: false });
    assert.deepEqual([result.status, result.paymentStatus, result.refund, stripe.refunds.size], ["cancelled", "paid", null, 0]);
  });

  it("does not delete an order that can still be paid or holds money", async () => {
    const open = await openCardOrder();
    await assert.rejects(() => orderService.remove(TEST_ACTOR, open.order.id), /can still pay/);
    const { order } = await paidCardOrder(stripe);
    await assert.rejects(() => orderService.remove(TEST_ACTOR, order.id), /holds a card payment/);
    const all = Number((await orderState(order.id)).paid);
    stripe.refund = "unreachable";
    await refundService.create(TEST_ACTOR, order.id, { amount: all, reason: "", requestKey: randomUUID() });
    await assert.rejects(() => orderService.remove(TEST_ACTOR, order.id), /waiting for Stripe/);
    stripe.refund = "succeeded";
    await pool.query("UPDATE payment_refund SET updated_at = now() - interval '1 hour'");
    await refundService.reconcilePending();
    await orderService.remove(TEST_ACTOR, order.id);
    assert.equal((await orderState(order.id)).deleted, true);
  });
});
