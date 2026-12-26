import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { migrationsDirectory } from "@/server/database/migrate";
import { closePool, pool } from "@/server/database/pool";
import { withTransaction } from "@/server/database/query";
import { webhookInboxRepository } from "@/server/database/repositories/payment/webhook-inbox.repository";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { savePaymentKeys } from "@/server/services/payments/payment-key-change.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { refundService } from "@/server/services/payments/refund.service";
import { processStripeInbox } from "@/server/services/payments/stripe-webhook.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";
import { CARD_EMAIL, countEmails, FakeStripe, insertTestActor, openCardOrder, orderState, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { countRows, expectAppError, productStock, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

const NEW_KEY = "sk_test_integration1111";
const request = (amount: number) => ({ amount, reason: "", requestKey: randomUUID() });

async function changeKey(confirmOpenPayments = false) {
  const { version } = await paymentSettingsService.view();
  return savePaymentKeys(TEST_ACTOR, { secretKey: NEW_KEY, version, confirmOpenPayments });
}

const expireAttempts = () => pool.query("UPDATE payment_attempt SET expires_at = now() - interval '1 minute', created_at = now() - interval '1 hour'");
const ageRefunds = (interval: string) => pool.query("UPDATE payment_refund SET updated_at = now() - $1::interval, created_at = now() - $1::interval", [interval]);

describe("recovering payments and prices (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    await insertTestActor();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("keeps the price customers paid for a stored 15/150, and honours a later 15/150", async () => {
    const sql = await readFile(path.join(migrationsDirectory(), "0032_keep_effective_shipping_price.sql"), "utf8");
    const before = await pool.query("SELECT standard_shipping_fee, free_shipping_threshold, free_shipping_enabled, tax_enabled, tax_rate FROM storefront_setting");
    const [fee, threshold, free, tax, rate] = Object.values(before.rows[0] as Record<string, unknown>);
    for (const table of ["storefront_setting", "storefront_draft"]) {
      await pool.query(`UPDATE ${table} SET currency = 'USD', standard_shipping_fee = 15, free_shipping_threshold = 150, free_shipping_enabled = false, tax_enabled = true, tax_rate = 6`);
    }
    await withTransaction((client) => client.query(sql));
    const { commerce, content } = await storefrontService.getFull();
    assert.deepEqual([commerce.standardShippingFee, commerce.freeShippingThreshold, commerce.freeShippingEnabled, commerce.taxEnabled], [10, 100, true, false]);
    const draft = await storefrontDraftService.getDraft();
    assert.deepEqual([draft.commerce.standardShippingFee, draft.commerce.freeShippingThreshold, draft.commerce.taxEnabled], [10, 100, false]);
    const saved = await storefrontDraftService.saveDraft(TEST_ACTOR, { content, commerce: { ...commerce, standardShippingFee: 15, freeShippingThreshold: 150 }, version: draft.version });
    await storefrontDraftService.publish(TEST_ACTOR, saved.version);
    assert.equal((await storefrontService.getFull()).commerce.standardShippingFee, 15);
    // Other prices are never touched.
    await pool.query("UPDATE storefront_setting SET standard_shipping_fee = 1, free_shipping_threshold = 5");
    await withTransaction((client) => client.query(sql));
    assert.equal((await storefrontService.getFull()).commerce.standardShippingFee, 1);
    for (const table of ["storefront_setting", "storefront_draft"]) {
      await pool.query(`UPDATE ${table} SET standard_shipping_fee = $1, free_shipping_threshold = $2, free_shipping_enabled = $3, tax_enabled = $4, tax_rate = $5`, [fee, threshold, free, tax, rate]);
    }
  });

  it("refuses a different secret key while a customer can still pay, even when confirmed", async () => {
    await openCardOrder();
    const error = await expectAppError(() => changeKey(), ERROR_CODES.CONFLICT);
    assert.match(error.message, /1 card payment/);
    await expectAppError(() => changeKey(true), ERROR_CODES.CONFLICT);
    assert.equal((await paymentSettingsService.view()).secretKeyLast4, "");
  });

  it("closes expired payments with the old key and then changes it", async () => {
    const { order, productId, intentId } = await openCardOrder();
    await expireAttempts();
    await changeKey();
    assert.equal(stripe.intents.get(intentId)?.status, "canceled");
    assert.equal((await orderState(order.id)).status, "cancelled");
    assert.equal(await productStock(productId), 5);
  });

  it("settles or waits for pending refunds before the key changes", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "pending";
    await refundService.create(TEST_ACTOR, order.id, request(5));
    assert.match((await expectAppError(() => changeKey(), ERROR_CODES.CONFLICT)).message, /1 refund/);
    for (const [key, refund] of stripe.refunds) {
      stripe.refunds.set(key, { ...refund, status: "succeeded" });
    }
    await changeKey();
    assert.equal((await orderState(order.id)).refunded, "5.00");
  });

  it("changes a revoked key only after the admin confirms", async () => {
    await openCardOrder();
    stripe.key = "revoked";
    const error = await expectAppError(() => changeKey(), ERROR_CODES.CONFLICT);
    assert.equal(error.fields[0]?.field, "confirmOpenPayments");
    assert.equal((await changeKey(true)).secretKeyLast4, "1111");
  });

  it("does not change the key while Stripe is unreachable", async () => {
    await openCardOrder();
    stripe.offline = true;
    await expectAppError(() => changeKey(true), ERROR_CODES.PAYMENT_PROVIDER);
  });

  it("ends an expired payment the saved key can't find and alerts the owner", async () => {
    const { order, productId, intentId } = await openCardOrder();
    stripe.key = "missing";
    await pool.query("UPDATE payment_attempt SET created_at = now() - interval '10 minutes'");
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal((await orderState(order.id)).status, "pending", "not before the payment window ends");
    await expireAttempts();
    await cardPaymentService.reconcileOpenAttempts();
    assert.deepEqual([(await orderState(order.id)).status, (await orderState(order.id)).payment_status], ["cancelled", "canceled"]);
    assert.equal(await productStock(productId), 5);
    assert.equal(await countEmails("payment not found"), 1);
    await orderService.remove(TEST_ACTOR, order.id);
    stripe.key = "valid";
    await applyPaymentIntent(stripe.pay(intentId));
    assert.equal((await orderState(order.id)).deleted, false, "a late payment still surfaces");
  });

  it("lets the admin cancel an expired order whose payment can't be found", async () => {
    const { order } = await openCardOrder();
    stripe.key = "missing";
    await expireAttempts();
    assert.equal((await orderCancelService.cancel(TEST_ACTOR, order.id)).status, "cancelled");
  });

  it("does not let failing payments starve the others", async () => {
    const dead = await openCardOrder();
    const good = await openCardOrder();
    await expireAttempts();
    await pool.query("UPDATE payment_attempt SET created_at = now() - interval '2 hours', updated_at = now() - interval '2 hours' WHERE sales_order_id = $1", [dead.order.id]);
    stripe.intents.delete(dead.intentId);
    await cardPaymentService.reconcileOpenAttempts(1);
    await cardPaymentService.reconcileOpenAttempts(1);
    assert.equal((await orderState(good.order.id)).status, "cancelled");
  });

  it("keeps an old refund that can't be looked up pending, stores why and alerts the owner once", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "unreachable";
    await refundService.create(TEST_ACTOR, order.id, request(5));
    stripe.key = "missing";
    await ageRefunds("3 minutes");
    await refundService.reconcilePending();
    assert.equal(await countEmails("refund needs checking"), 0, "not while it can still be resent");
    for (const _run of [1, 2]) {
      await ageRefunds("25 hours");
      await refundService.reconcilePending();
    }
    const [refund] = await refundService.list(order.id);
    assert.equal(refund?.status, "pending");
    assert.match(refund?.error ?? "", /No such payment_intent/);
    assert.equal(await countEmails("refund needs checking"), 1);
  });

  it("does not promise a refund in the cancel email, and tells the owner when Stripe refuses it", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "refused";
    await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true });
    const mail = await pool.query<{ text: string }>("SELECT payload->>'text' AS text FROM outbox WHERE payload->>'subject' LIKE '%was cancelled'");
    assert.doesNotMatch(mail.rows[0]?.text ?? "", /We are refunding|was not charged/);
    assert.match(mail.rows[0]?.text ?? "", /If a refund is sent to your card, you will get another email/);
    assert.equal(await countEmails("refund failed"), 1);
    assert.equal(await countEmails("Refund for your order"), 0);
  });

  it("does not ship an order whose whole payment is being refunded", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "pending";
    const paid = Number((await orderState(order.id)).paid);
    await refundService.create(TEST_ACTOR, order.id, request(paid));
    const error = await expectAppError(() => orderService.updateStatus(TEST_ACTOR, order.id, "processing"), ERROR_CODES.CONFLICT);
    assert.match(error.message, /waiting for Stripe/);
  });

  it("refuses a second cancel-and-refund while the cancelled order still holds money", async () => {
    const { order } = await paidCardOrder(stripe);
    await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: false });
    const error = await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true }), ERROR_CODES.CONFLICT);
    assert.equal(error.message, "Already cancelled; refund it below.");
  });

  it("finishes an admin cancellation whose Stripe answer was lost, once", async () => {
    const { order, intentId } = await openCardOrder();
    stripe.loseCancelAnswer = true;
    const error = await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.PAYMENT_PROVIDER);
    assert.match(error.message, /not known yet/);
    const canceled = stripe.intents.get(intentId);
    assert.ok(canceled);
    await applyPaymentIntent(canceled);
    assert.equal(await countEmails("was cancelled"), 0);
    await Promise.all([1, 2].map(() => orderCancelService.cancel(TEST_ACTOR, order.id)));
    assert.equal(await countEmails("was cancelled"), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND action = 'order.status_changed'", [order.id]), 1);
  });

  it("finishes it from Stripe's webhook too, without a retry", async () => {
    const { order, intentId } = await openCardOrder();
    stripe.loseCancelAnswer = true;
    await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.PAYMENT_PROVIDER);
    const event = { id: `evt_${randomUUID()}`, type: "payment_intent.canceled", data: { object: { ...stripe.intents.get(intentId) } } };
    await webhookInboxRepository.accept(event.id, event.type, event);
    assert.deepEqual(await processStripeInbox(), { processed: 1, failed: 0 });
    assert.equal(await countEmails("was cancelled"), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND actor_id = $2 AND action = 'order.status_changed'", [order.id, TEST_ACTOR.id]), 1);
  });

  it("allows a repeated cancel-and-refund while the refund is already waiting", async () => {
    const { order } = await paidCardOrder(stripe);
    stripe.refund = "pending";
    await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true });
    assert.equal((await orderCancelService.cancel(TEST_ACTOR, order.id, { refund: true })).refund, null);
    assert.equal((await refundService.list(order.id)).length, 1);
  });

  it("does not email about an order the shopper cancelled", async () => {
    const { order } = await openCardOrder();
    await cardPaymentService.cancel(order.orderNumber, CARD_EMAIL);
    await orderCancelService.cancel(TEST_ACTOR, order.id);
    assert.equal(await countEmails("was cancelled"), 0);
  });

  it("emails every real tracking change, also a corrected link or a value used before", async () => {
    const { order } = await paidCardOrder(stripe);
    await orderService.updateStatus(TEST_ACTOR, order.id, "processing");
    await orderService.updateStatus(TEST_ACTOR, order.id, "shipped");
    const steps = [["A", "https://a.example/1"], ["A", "https://a.example/2"], ["B", ""], ["A", "https://a.example/2"], ["B", ""], ["B", ""]] as const;
    for (const [number, url] of steps) {
      await orderService.updateTracking(TEST_ACTOR, order.id, number, url);
    }
    assert.equal(await countEmails("Tracking for"), 5);
  });
});
