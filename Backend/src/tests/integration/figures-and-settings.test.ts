import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, beforeEach, describe, it, mock } from "node:test";

import { sealSecret } from "@/lib/secret-box";
import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { savePaymentKeys } from "@/server/services/payments/payment-key-change.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { refundService } from "@/server/services/payments/refund.service";
import { FakeStripe, insertTestActor, openCardOrder, paidCardOrder } from "@/tests/integration/support/fake-stripe";
import { checkoutInput, enableCardPayments, expectAppError, insertProduct, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

const OLD_KEY = "sk_test_integration0000";
const NEW_KEY = "sk_test_integration1111";

async function configuredStripe(codEnabled: boolean) {
  await enableCardPayments();
  await pool.query(
    `UPDATE payment_settings SET stripe_secret_key_enc = $1, stripe_webhook_secret_enc = $2, stripe_webhook_secret_last4 = '0000',
       stripe_webhook_endpoint_id = 'we_old', stripe_account_id = 'acct_old', cod_enabled = $3 WHERE id = 1`,
    [sealSecret(OLD_KEY), sealSecret("whsec_integration0000"), codEnabled],
  );
  return paymentSettingsService.view();
}

describe("sales figures and Stripe settings (real PostgreSQL)", () => {
  let stripe: FakeStripe;
  beforeEach(async () => {
    await resetData();
    await insertTestActor();
    stripe = new FakeStripe().install();
  });
  afterEach(() => mock.restoreAll());
  after(closePool);

  it("counts cash orders and paid card orders minus refunds, not unpaid ones", async () => {
    await openCardOrder();
    const { order } = await paidCardOrder(stripe);
    await refundService.create(TEST_ACTOR, order.id, { amount: 10, reason: "", requestKey: randomUUID() });
    const productId = await insertProduct({ stock: 5 });
    const { order: cash } = await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID());
    const summary = await orderService.summarize();
    assert.equal(summary.orders, 2);
    assert.equal(summary.revenue, Math.round((order.total - 10 + cash.total) * 100) / 100);
    assert.equal(summary.toFulfil, 2);
    assert.equal(summary.topSkus.length, 2);
  });

  it("limits sales to the chosen days and keeps other currencies apart", async () => {
    const productId = await insertProduct({ stock: 5 });
    const place = async () => (await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID())).order;
    const [recent, old, foreign] = [await place(), await place(), await place()];
    await pool.query("UPDATE sales_order SET created_at = now() - interval '40 days' WHERE id = $1", [old.id]);
    await pool.query("UPDATE sales_order SET currency = 'EUR' WHERE id = $1", [foreign.id]);
    const month = await orderService.summarize(30);
    assert.deepEqual([month.orders, month.revenue], [1, recent.total]);
    assert.deepEqual(month.otherCurrencies.map((row) => [row.currency, row.orders]), [["EUR", 1]]);
    assert.equal(month.topSkus[0]?.units, 1);
    assert.equal((await orderService.summarize()).orders, 2);
    assert.equal(month.byStatus[0]?.count, 3);
  });

  it("clears the webhook and the account when the secret key changes, and says what it switched", async () => {
    const before = await configuredStripe(false);
    const after = await savePaymentKeys(TEST_ACTOR, { secretKey: NEW_KEY, version: before.version });
    assert.deepEqual([after.webhookConfigured, after.webhookSecretLast4, after.accountId, after.stripeEnabled, after.codEnabled], [false, "", null, false, true]);
    assert.match((after.notices ?? []).join(" "), /Card payments were switched off.*Cash on delivery was switched on.*webhook again/);
    await expectAppError(
      () => paymentSettingsService.setMethods(TEST_ACTOR, { codEnabled: true, cardEnabled: true, version: after.version }),
      ERROR_CODES.VALIDATION_FAILED,
    );
  });

  it("changes nothing when the same secret key is saved again", async () => {
    const before = await configuredStripe(false);
    const after = await savePaymentKeys(TEST_ACTOR, { secretKey: OLD_KEY, version: before.version });
    assert.deepEqual([after.webhookConfigured, after.accountId, after.stripeEnabled, after.codEnabled], [true, "acct_old", true, false]);
    assert.deepEqual(after.notices, []);
  });

  it("removes earlier webhook endpoints of this store when it creates a new one", async () => {
    const before = await configuredStripe(true);
    stripe.endpoints.set("we_stale", { id: "we_stale", url: before.webhookUrl, secret: "" });
    stripe.endpoints.set("we_other", { id: "we_other", url: "https://other.example.com/hook", secret: "" });
    const after = await paymentSettingsService.setupWebhook(TEST_ACTOR, before.version);
    assert.equal(after.webhookConfigured, true);
    assert.equal(stripe.endpoints.size, 2);
    assert.ok(stripe.endpoints.has("we_other") && !stripe.endpoints.has("we_stale"));
  });

  it("explains an unreachable Stripe to the admin", async () => {
    const before = await configuredStripe(true);
    stripe.offline = true;
    const error = await expectAppError(() => paymentSettingsService.testConnection(TEST_ACTOR, before.version), ERROR_CODES.PAYMENT_PROVIDER);
    assert.match(error.message, /did not answer/);
  });
});
