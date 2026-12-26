import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { applyPaymentIntent } from "@/server/services/payments/apply-payment-intent";
import { applyStripeRefund } from "@/server/services/payments/apply-stripe-refund";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { savePaymentKeys } from "@/server/services/payments/payment-key-change.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { refundService } from "@/server/services/payments/refund.service";
import { CARD_EMAIL, countEmails, dashboardRefund, FakeStripe, insertTestActor, openCardOrder, orderState, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { checkoutInput, countRows, expectAppError, insertProduct, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

async function changeKey(confirmOpenPayments = false) {
  const { version } = await paymentSettingsService.view();
  return savePaymentKeys(TEST_ACTOR, { secretKey: "sk_test_integration1111", version, confirmOpenPayments });
}

/** Ends the payment window and makes every payment due for its next check. */
const age = (expired: string) =>
  pool.query("UPDATE payment_attempt SET expires_at = now() - $1::interval, created_at = now() - $1::interval, updated_at = now() - interval '2 hours'", [expired]);

async function texts(subjectPart: string): Promise<string> {
  const result = await pool.query<{ text: string }>("SELECT payload->>'text' AS text FROM outbox WHERE payload->>'subject' LIKE '%' || $1 || '%'", [subjectPart]);
  return result.rows.map((row) => row.text).join("\n---\n");
}

const cancellations = (orderId: string) =>
  countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND actor_id = $2 AND action = 'order.status_changed'", [orderId, TEST_ACTOR.id]);

describe("payments that need another look (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    await insertTestActor();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  /** A paid or unpaid order that was closed because the saved key belongs to another account. */
  async function closedWithWrongKey(paid: boolean) {
    const placed = await openCardOrder();
    if (paid) {
      stripe.pay(placed.intentId);
    }
    stripe.key = "missing";
    await age("1 hour");
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal((await orderState(placed.order.id)).status, "cancelled");
    return placed;
  }

  it("does not claim that a payment it can't find is unpaid", async () => {
    await closedWithWrongKey(true);
    assert.match(await texts("payment not found"), /We could not check whether it was paid\./);
    assert.doesNotMatch(await texts("payment not found"), /unpaid/);
  });

  it("finds the money when the right key is back", async () => {
    const { order } = await closedWithWrongKey(true);
    assert.equal((await cardPaymentService.reconcileOpenAttempts()).checked, 0, "not on every run");
    await age("1 hour");
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal(await countEmails("payment not found"), 1);
    stripe.key = "valid";
    await age("5 days");
    await cardPaymentService.reconcileOpenAttempts();
    const state = await orderState(order.id);
    assert.deepEqual([state.status, state.payment_status], ["cancelled", "paid"]);
    assert.ok(Number(state.paid) > 0);
    assert.match(await texts("payment alert"), /cancelled/);
  });

  it("cancels it at Stripe when it turns out unpaid, and then stops checking", async () => {
    const { intentId } = await closedWithWrongKey(false);
    stripe.key = "valid";
    await age("1 hour");
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal(stripe.intents.get(intentId)?.status, "canceled");
    await age("1 hour");
    assert.equal((await cardPaymentService.reconcileOpenAttempts()).checked, 0);
  });

  it("checks old ones again after a key change", async () => {
    const { order } = await closedWithWrongKey(true);
    stripe.key = "valid";
    await age("30 days");
    assert.equal((await cardPaymentService.reconcileOpenAttempts()).checked, 0);
    await changeKey();
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal((await orderState(order.id)).payment_status, "paid");
  });

  /** A card order whose PaymentIntent does not exist yet. */
  async function orderWithoutIntent() {
    await openCardOrder();
    await resetOpenAttempts();
    const productId = await insertProduct({ stock: 5 });
    return (await checkout(checkoutInput([{ productId, quantity: 1 }], CARD_EMAIL, "online"), null, randomUUID())).order;
  }
  async function resetOpenAttempts() {
    await age("1 hour");
    await cardPaymentService.reconcileOpenAttempts();
  }

  it("does not change the key while a payment is being created", async () => {
    await orderWithoutIntent();
    assert.match((await expectAppError(() => changeKey(), ERROR_CODES.CONFLICT)).message, /1 card payment/);
    stripe.key = "revoked";
    const error = await expectAppError(() => changeKey(), ERROR_CODES.CONFLICT);
    assert.equal(error.fields[0]?.field, "confirmOpenPayments");
    assert.equal((await changeKey(true)).secretKeyLast4, "1111");
  });

  it("creates no payment after the window ended", async () => {
    const order = await orderWithoutIntent();
    await age("1 hour");
    const before = stripe.intents.size;
    await expectAppError(() => cardPaymentService.session(order.orderNumber, CARD_EMAIL), ERROR_CODES.CONFLICT);
    assert.equal(stripe.intents.size, before);
    assert.equal((await cardPaymentService.cancel(order.orderNumber, CARD_EMAIL)).status, "cancelled");
    assert.equal(stripe.intents.size, before);
    assert.equal((await changeKey()).secretKeyLast4, "1111");
  });

  it("finishes a lost admin cancellation from the worker, once", async () => {
    const { order } = await openCardOrder();
    stripe.loseCancelAnswer = true;
    await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.PAYMENT_PROVIDER);
    await pool.query("UPDATE payment_attempt SET created_at = now() - interval '10 minutes'");
    await cardPaymentService.reconcileOpenAttempts();
    assert.equal(await countEmails("was cancelled"), 1, "without a retry");
    await orderCancelService.cancel(TEST_ACTOR, order.id);
    assert.deepEqual([await countEmails("was cancelled"), await cancellations(order.id)], [1, 1]);
    assert.match(await texts("was cancelled"), /Your card was not charged/);
  });

  it("does not say nothing was charged when Stripe took and returned a wrong amount", async () => {
    const { order, intentId } = await openCardOrder();
    await applyPaymentIntent(stripe.pay(intentId, 100));
    await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.CONFLICT);
    await applyStripeRefund(dashboardRefund(intentId, 100));
    assert.equal(await countEmails("was cancelled"), 1);
    assert.doesNotMatch(await texts("was cancelled"), /not charged/);
  });

  it("finishes it for a payment that can't be found, without saying nothing was charged", async () => {
    const { order } = await openCardOrder();
    stripe.offline = true;
    await expectAppError(() => orderCancelService.cancel(TEST_ACTOR, order.id), ERROR_CODES.PAYMENT_PROVIDER);
    stripe.offline = false;
    stripe.key = "missing";
    await age("1 hour");
    await cardPaymentService.reconcileOpenAttempts();
    assert.deepEqual([await countEmails("was cancelled"), await cancellations(order.id)], [1, 1]);
    assert.doesNotMatch(await texts("was cancelled"), /not charged/);
    assert.match(await texts("was cancelled"), /If you see a charge/);
  });

  it("puts the owner's saved phone number in every customer message", async () => {
    await pool.query("UPDATE storefront_setting SET content = jsonb_set(coalesce(content, '{}'::jsonb), '{supportPhone}', '\"(301) 555-0123\"')");
    try {
      const { order } = await paidCardOrder(stripe);
      await orderService.updateStatus(TEST_ACTOR, order.id, "processing");
      await orderService.updateStatus(TEST_ACTOR, order.id, "shipped");
      await orderService.updateTracking(TEST_ACTOR, order.id, "A1", "");
      await refundService.create(TEST_ACTOR, order.id, { amount: 1, reason: "", requestKey: randomUUID() });
      const other = await paidCardOrder(stripe);
      await orderCancelService.cancel(TEST_ACTOR, other.order.id, { refund: false });
      const messages = await pool.query<{ text: string }>(
        `SELECT coalesce(payload->>'text', payload->>'body') AS text FROM outbox
         WHERE payload->>'to' = $1 OR (topic LIKE '%whatsapp%' AND payload->>'body' LIKE 'Hi %')`,
        [CARD_EMAIL],
      );
      assert.ok(messages.rows.length >= 9, String(messages.rows.length));
      for (const { text } of messages.rows) {
        assert.match(text, /\+1 301 555 0123/);
        assert.doesNotMatch(text, /4433514/);
      }
    } finally {
      await pool.query("UPDATE storefront_setting SET content = content - 'supportPhone'");
    }
  });
});
