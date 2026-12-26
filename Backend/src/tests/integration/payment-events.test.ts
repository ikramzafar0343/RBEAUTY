import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import type { StripePaymentIntent } from "@/server/payments/stripe-client";
import { orderService } from "@/server/services/orders/order.service";
import { applyDispute } from "@/server/services/payments/apply-dispute";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import { applyStripeRefund } from "@/server/services/payments/apply-stripe-refund";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { CARD_EMAIL, countEmails, dashboardRefund, dispute, emailSubjects, FakeStripe, openCardOrder, orderState, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { productStock, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";

const ADMIN = { id: TEST_ACTOR.id, role: "SUPER_ADMIN" } as const;

describe("money events that happen at Stripe (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("tells the owner about a payment for a cancelled order and does not thank the customer", async () => {
    const { order, intentId, productId } = await openCardOrder();
    await cardPaymentService.cancel(order.orderNumber, CARD_EMAIL);
    await applyPaymentIntent(stripe.pay(intentId));
    await applyPaymentIntent(stripe.pay(intentId));
    const state = await orderState(order.id);
    assert.equal(state.status, "cancelled");
    assert.equal(state.payment_status, "paid");
    assert.equal(await productStock(productId), 5);
    const subjects = await emailSubjects();
    assert.equal(subjects.length, 1);
    assert.match(subjects[0] ?? "", /payment for cancelled order/);
    assert.deepEqual((await orderService.summarize()).paymentAlerts.map((alert) => alert.kind), ["cancelled_paid"]);
  });

  it("brings a deleted order back when it is paid after all", async () => {
    const { order, intentId } = await openCardOrder();
    await cardPaymentService.cancel(order.orderNumber, CARD_EMAIL);
    await orderService.remove(TEST_ACTOR, order.id);
    assert.equal((await orderState(order.id)).deleted, true);
    await applyPaymentIntent(stripe.pay(intentId));
    const state = await orderState(order.id);
    assert.deepEqual([state.deleted, state.status, state.payment_status], [false, "cancelled", "paid"]);
    assert.equal(await countEmails("payment for cancelled order"), 1);
  });

  it("reports a payment that names an order this store does not have", async () => {
    const intent = { id: "pi_lost", object: "payment_intent", amount: 500, amount_received: 500, currency: "usd", status: "succeeded", client_secret: null, metadata: { order_id: randomUUID() } } as StripePaymentIntent;
    await applyPaymentIntent(intent);
    await applyPaymentIntent({ ...intent, id: "pi_foreign", metadata: {} });
    assert.equal(await countEmails("payment without an order"), 1);
  });

  it("flags a wrong amount, blocks deletion, and cancels the order once Stripe refunded it", async () => {
    const { order, intentId, productId } = await openCardOrder();
    await applyPaymentIntent(stripe.pay(intentId, 100));
    assert.equal((await orderState(order.id)).payment_status, "awaiting_payment");
    assert.equal(await countEmails("wrong amount"), 1);
    assert.equal((await orderService.getByOrderNumber(order.orderNumber, ADMIN)).unmatchedPayment, 1);
    assert.deepEqual((await orderService.summarize()).paymentAlerts.map((alert) => alert.kind), ["wrong_amount"]);
    await assert.rejects(() => orderService.remove(TEST_ACTOR, order.id), /different amount/);

    await applyStripeRefund(dashboardRefund(intentId, 100));
    const state = await orderState(order.id);
    assert.deepEqual([state.status, state.payment_status], ["cancelled", "canceled"]);
    assert.equal(await productStock(productId), 5);
    assert.deepEqual((await orderService.summarize()).paymentAlerts, []);
  });

  it("records refunds made in the Stripe Dashboard once, on the order and by email", async () => {
    const { order, intentId } = await paidCardOrder(stripe);
    const refund = dashboardRefund(intentId, 150);
    await applyStripeRefund({ ...refund, status: "pending" });
    assert.equal((await orderState(order.id)).refunded, "0.00");
    await Promise.all([applyStripeRefund(refund), applyStripeRefund(refund)]);
    await applyStripeRefund({ ...refund, status: "pending" });
    const state = await orderState(order.id);
    assert.deepEqual([state.payment_status, state.refunded], ["partially_refunded", "1.50"]);
    assert.equal(await countEmails("refund made in Stripe"), 1);
    assert.equal(await countEmails("Refund for your order"), 1);
  });

  it("takes a refund back when the bank rejects it later", async () => {
    const { order, intentId } = await paidCardOrder(stripe);
    const refund = dashboardRefund(intentId, 150);
    await applyStripeRefund(refund);
    await applyStripeRefund({ ...refund, status: "failed", failure_reason: "expired_or_canceled_card" });
    await applyStripeRefund(refund);
    assert.deepEqual([(await orderState(order.id)).payment_status, (await orderState(order.id)).refunded], ["paid", "0.00"]);
    assert.equal(await countEmails("refund failed"), 1);
  });

  it("clears a dispute the shop won and books one it lost", async () => {
    const won = await paidCardOrder(stripe);
    await applyDispute(dispute(won.intentId, 500, "needs_response", "dp_won"), false);
    assert.equal((await orderState(won.order.id)).payment_status, "disputed");
    await assert.rejects(() => orderService.updateStatus(TEST_ACTOR, won.order.id, "processing"), /disputed/);
    await applyDispute(dispute(won.intentId, 500, "won", "dp_won"), true);
    assert.equal((await orderState(won.order.id)).payment_status, "paid");

    const lost = await paidCardOrder(stripe);
    const all = Math.round(Number((await orderState(lost.order.id)).paid) * 100);
    await applyDispute(dispute(lost.intentId, all, "needs_response", "dp_lost"), false);
    await applyDispute(dispute(lost.intentId, all, "lost", "dp_lost"), true);
    const state = await orderState(lost.order.id);
    assert.deepEqual([state.payment_status, state.refunded], ["refunded", state.paid]);
    assert.equal(await countEmails("is disputed"), 2);
    assert.equal(await countEmails("dispute closed"), 2);
  });

  it("does not reopen a dispute whose events arrive in the wrong order", async () => {
    const { order, intentId } = await paidCardOrder(stripe);
    await applyDispute(dispute(intentId, 500, "won"), true);
    await applyDispute(dispute(intentId, 500, "needs_response"), false);
    assert.equal((await orderState(order.id)).payment_status, "paid");
    assert.equal(await countEmails("is disputed"), 0);
  });

  it("clears an order that was marked disputed before disputes were stored", async () => {
    const { order, intentId } = await paidCardOrder(stripe);
    await pool.query("UPDATE sales_order SET payment_status = 'disputed' WHERE id = $1", [order.id]);
    await applyDispute(dispute(intentId, 500, "won"), true);
    assert.equal((await orderState(order.id)).payment_status, "paid");
  });

  it("answers the payment state while open, and applies a payment whose webhook is missing", async () => {
    const { order, intentId } = await openCardOrder();
    assert.deepEqual(await cardPaymentService.status(order.orderNumber, CARD_EMAIL), { paymentStatus: "awaiting_payment", open: true });
    stripe.pay(intentId);
    assert.deepEqual(await cardPaymentService.status(order.orderNumber, CARD_EMAIL), { paymentStatus: "paid", open: false });
    await assert.rejects(() => cardPaymentService.status(order.orderNumber, "other@example.com"), /not found/i);
  });
});
