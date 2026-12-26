import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { ORDER_STATUS } from "@/constants/order-status";
import { sealSecret } from "@/lib/secret-box";
import { type PromoInput, promoInputSchema, promoQuoteSchema } from "@/schemas/promo";
import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";
import { promoService } from "@/server/services/promo/promo.service";
import { promoCheckoutService } from "@/server/services/promo/promo-checkout.service";
import {
  checkoutInput,
  countRows,
  enableCardPayments,
  expectAppError,
  insertProduct,
  outcomeOf,
  productStock,
  resetData,
  TEST_ACTOR,
} from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

function promoInput(overrides: Partial<PromoInput> = {}): PromoInput {
  return promoInputSchema.parse({ code: "SAVE", discountType: "fixed", amount: 5.5, minSubtotal: 0, ...overrides });
}

const USED = "SELECT COUNT(*) FROM promo_redemption WHERE released_at IS NULL";

function place(productId: string, email = "buyer@example.com", method: "cod" | "online" = "cod", overrides = {}) {
  return checkout(checkoutInput([{ productId, quantity: 1 }], email, method, { promoCode: "save", ...overrides }), null, randomUUID());
}

async function refusal(run: () => Promise<unknown>): Promise<string> {
  const error = await expectAppError(run, ERROR_CODES.VALIDATION_FAILED);
  assert.equal(error.fields[0]?.field, "promoCode");
  return error.fields[0]?.message ?? "";
}

describe("promo codes (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("quotes exactly what checkout then charges, including cents, and stores nothing", async () => {
    const productId = await insertProduct({ stock: 5, price: "40.00" });
    await promoService.create(TEST_ACTOR, promoInput());
    const quote = await promoCheckoutService.quote(promoQuoteSchema.parse({ promoCode: "save", items: [{ productId, quantity: 1 }] }));
    assert.equal(quote.discount, 5.5);
    assert.equal(await countRows(USED), 0);
    assert.equal(await productStock(productId), 5);
    const { order } = await place(productId, "buyer@example.com", "cod", { expectedTotal: quote.total });
    assert.equal(order.total, quote.total);
    assert.equal(order.promoCode, "SAVE");
  });

  it("refuses to charge a total the shopper did not see, and keeps nothing", async () => {
    const productId = await insertProduct({ stock: 5, price: "40.00" });
    const error = await expectAppError(() => place(productId, "a@example.com", "cod", { promoCode: undefined, expectedTotal: 1 }), ERROR_CODES.PRICE_CHANGED);
    assert.equal(error.statusCode, 409);
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order"), 0);
    assert.equal(await productStock(productId), 5);
  });

  it("replays an order when only the displayed total differs", async () => {
    const productId = await insertProduct({ stock: 5, price: "40.00" });
    const key = randomUUID();
    const input = checkoutInput([{ productId, quantity: 1 }]);
    const first = await checkout(input, null, key);
    const again = await checkout({ ...input, expectedTotal: 1 }, null, key);
    assert.equal(again.replayed, true);
    assert.equal(again.order.id, first.order.id);
  });

  it("gives the last use to one of several simultaneous checkouts", async () => {
    // Different products, so only the code's own lock can keep them apart.
    const products = await Promise.all(Array.from({ length: 6 }, () => insertProduct({ stock: 1 })));
    await promoService.create(TEST_ACTOR, promoInput({ maxUses: 1 }));
    const outcomes = await Promise.all(products.map((id, index) => outcomeOf(() => place(id, `buyer${index}@example.com`))));
    assert.equal(outcomes.filter((outcome) => outcome === "created").length, 1, outcomes.join(","));
    assert.equal(outcomes.filter((outcome) => outcome === ERROR_CODES.VALIDATION_FAILED).length, 5, outcomes.join(","));
    assert.equal(await countRows(USED), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM product WHERE stock = 1"), 5);
  });

  it("limits uses per customer whatever the letter case of the email", async () => {
    const productId = await insertProduct({ stock: 9 });
    await promoService.create(TEST_ACTOR, promoInput({ maxUsesPerCustomer: 1 }));
    await place(productId, "Buyer@Example.com");
    assert.match(await refusal(() => place(productId, "buyer@example.com")), /already used/);
    const quoted = { promoCode: "SAVE", email: "BUYER@example.com", items: [{ productId, quantity: 1 }] };
    assert.match(await refusal(() => promoCheckoutService.quote(promoQuoteSchema.parse(quoted))), /already used/);
    await place(productId, "other@example.com");
  });

  it("checks the dates and the minimum order", async () => {
    const productId = await insertProduct({ stock: 9, price: "40.00" });
    const promo = await promoService.create(TEST_ACTOR, promoInput({ endsOn: "2020-01-31" }));
    assert.match(await refusal(() => place(productId)), /expired/);
    await promoService.update(TEST_ACTOR, promo.id, { ...promoInput({ startsOn: "2999-01-01" }), version: 1 });
    assert.match(await refusal(() => place(productId)), /can't be used yet/);
    await promoService.update(TEST_ACTOR, promo.id, { ...promoInput({ minSubtotal: 50 }), version: 2 });
    assert.match(await refusal(() => place(productId)), /\$50\.00/);
    assert.match(await refusal(() => place(productId, "a@example.com", "cod", { promoCode: "NOPE" })), /not valid/);
  });

  it("gives the use back when the store cancels or an unpaid card order expires", async () => {
    const productId = await insertProduct({ stock: 9 });
    await promoService.create(TEST_ACTOR, promoInput({ maxUses: 1 }));
    const { order } = await place(productId);
    assert.match(await refusal(() => place(productId)), /used up/);
    await orderService.updateStatus(TEST_ACTOR, order.id, ORDER_STATUS.CANCELLED);
    await enableCardPayments();
    await pool.query("UPDATE payment_settings SET stripe_secret_key_enc = $1 WHERE id = 1", [sealSecret("sk_test_integration0000")]);
    await place(productId, "card@example.com", "online");
    assert.equal(await countRows(USED), 1);
    await pool.query("UPDATE payment_attempt SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 minute'");
    assert.deepEqual(await cardPaymentService.reconcileOpenAttempts(), { checked: 1, canceled: 1 });
    assert.equal(await countRows(USED), 0);
    await place(productId);
  });

  it("refuses an edit made from an outdated form", async () => {
    const promo = await promoService.create(TEST_ACTOR, promoInput());
    const first = await promoService.update(TEST_ACTOR, promo.id, { ...promoInput({ maxUses: 5 }), version: promo.version });
    await expectAppError(
      () => promoService.update(TEST_ACTOR, promo.id, { ...promoInput({ maxUses: 99 }), version: promo.version }),
      ERROR_CODES.VERSION_CONFLICT,
    );
    assert.equal(first.max_uses, 5);
    assert.equal(await countRows("SELECT max_uses AS count FROM promo_code"), 5);
  });

  it("deletes an unused code, keeps a used one, and audits both changes", async () => {
    const productId = await insertProduct({ stock: 9 });
    const used = await promoService.create(TEST_ACTOR, promoInput());
    const unused = await promoService.create(TEST_ACTOR, promoInput({ code: "OTHER" }));
    await place(productId);
    const error = await expectAppError(() => promoService.remove(TEST_ACTOR, used.id), ERROR_CODES.CONFLICT);
    assert.match(error.message, /Turn it off instead/);
    await promoService.remove(TEST_ACTOR, unused.id);
    const list = await promoService.list();
    assert.deepEqual(list.map((promo) => [promo.code, promo.used_count]), [["SAVE", 1]]);
    assert.equal(await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE action = 'promo.deleted'"), 1);
  });

  it("still honours a code written by the previous release (no limits, no dates)", async () => {
    const productId = await insertProduct({ stock: 9, price: "40.00" });
    await pool.query("INSERT INTO promo_code (code, discount_type, amount, min_subtotal, active) VALUES ('SAVE', 'percentage', 10, 0, true)");
    assert.equal((await place(productId)).order.discountAmount, 4);
  });
});
