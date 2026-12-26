import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { productService } from "@/server/services/products/product.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";
import {
  checkoutInput,
  countRows,
  expectAppError,
  insertProduct,
  productStock,
  resetData,
  TEST_ACTOR,
} from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

describe("admin mutations (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("rejects a product update carrying a stale version (409 VERSION_CONFLICT) and audits the winner", async () => {
    const productId = await insertProduct({ stock: 5 });
    const updated = await productService.update(TEST_ACTOR, productId, { version: 1, stock: 8, expectedStock: 5 });
    assert.equal(updated.version, 2);
    const error = await expectAppError(
      () => productService.update(TEST_ACTOR, productId, { version: 1, stock: 99, expectedStock: 8 }),
      ERROR_CODES.VERSION_CONFLICT,
    );
    assert.equal(error.statusCode, 409);
    assert.equal(await productStock(productId), 8);
    assert.equal(
      await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE action = 'product.updated' AND entity_id = $1", [productId]),
      1,
    );
  });

  it("saves the storefront name of a collection (new) as its stored slug (new-arrivals)", async () => {
    const productId = await insertProduct({ stock: 3 });
    const updated = await productService.update(TEST_ACTOR, productId, {
      version: 1,
      category: "clippers-trimmers",
      categories: ["clippers-trimmers", "new"],
    });
    assert.deepEqual(updated.categories, ["clippers-trimmers", "new"]);
    const stored = await pool.query<{ categories: string[] }>("SELECT categories FROM product WHERE id = $1", [productId]);
    assert.deepEqual(stored.rows[0]?.categories, ["clippers-trimmers", "new-arrivals"]);
    // The editor sends back exactly what the API returned: it must save again without errors.
    const again = await productService.update(TEST_ACTOR, productId, {
      version: updated.version,
      category: updated.category,
      categories: updated.categories,
    });
    assert.equal(again.version, updated.version + 1);
  });

  it("stores colour photos in order and accepts a product with no sizes", async () => {
    const productId = await insertProduct({ stock: 4 });
    const colors = [
      { name: "Matte black", hex: "#111111", imageUrl: "/uploads/media/black.webp" },
      { name: "Silver", hex: "#c0c0c0", imageUrl: null },
      { name: "Gold", hex: "#d4af37", imageUrl: "/uploads/media/gold.webp" },
    ];
    const updated = await productService.update(TEST_ACTOR, productId, { version: 1, sizes: [], colors });
    assert.deepEqual(updated.sizes, []);
    assert.deepEqual(updated.colors, colors);
    // Saving again (no colour change) keeps photos and order.
    const again = await productService.update(TEST_ACTOR, productId, { version: updated.version, stock: 9, expectedStock: 4 });
    assert.deepEqual(again.colors, colors);
  });

  it("lets only one of two concurrent same-version product updates win", async () => {
    const productId = await insertProduct({ stock: 5 });
    const results = await Promise.allSettled([
      productService.update(TEST_ACTOR, productId, { version: 1, stock: 11, expectedStock: 5 }),
      productService.update(TEST_ACTOR, productId, { version: 1, stock: 12, expectedStock: 5 }),
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const version = await pool.query<{ version: number }>("SELECT version FROM product WHERE id = $1", [productId]);
    assert.equal(version.rows[0]?.version, 2);
  });

  it("releases stock exactly once when an order is cancelled concurrently, and not again on delete", async () => {
    const productId = await insertProduct({ stock: 10 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 3 }]), null, randomUUID());
    assert.equal(await productStock(productId), 7);
    await Promise.all(Array.from({ length: 5 }, () => orderCancelService.cancel(TEST_ACTOR, order.id)));
    assert.equal(await productStock(productId), 10);
    await orderService.remove(TEST_ACTOR, order.id);
    assert.equal(await productStock(productId), 10);
    assert.equal(
      await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND action = 'order.status_changed'", [order.id]),
      1,
    );
    assert.equal(await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_id = $1 AND action = 'order.deleted'", [order.id]), 1);
  });

  it("restocks when a pending order is deleted and rejects illegal transitions", async () => {
    const productId = await insertProduct({ stock: 4 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 4 }]), null, randomUUID());
    await expectAppError(() => orderService.updateStatus(TEST_ACTOR, order.id, "delivered"), ERROR_CODES.INVALID_STATE_TRANSITION);
    await orderService.remove(TEST_ACTOR, order.id);
    assert.equal(await productStock(productId), 4);
  });

  it("keeps the audit log append-only", async () => {
    const productId = await insertProduct({ stock: 1 });
    await productService.update(TEST_ACTOR, productId, { version: 1, stock: 2, expectedStock: 1 });
    await assert.rejects(pool.query("UPDATE admin_audit_log SET actor_email = 'x@example.com'"));
    await assert.rejects(pool.query("DELETE FROM admin_audit_log"));
  });

  it("publishes shipping and tax exactly as saved", async () => {
    const start = await storefrontDraftService.getDraft();
    const live = (await storefrontService.getFull()).commerce;
    const commerce = { ...start.commerce, currency: "USD", standardShippingFee: 15, freeShippingThreshold: 150, taxEnabled: true, taxRate: 6 };
    const saved = await storefrontDraftService.saveDraft(TEST_ACTOR, { content: start.content, commerce, version: start.version });
    const published = await storefrontDraftService.publish(TEST_ACTOR, saved.version);
    assert.deepEqual((await storefrontService.getFull()).commerce, commerce);
    const restored = await storefrontDraftService.saveDraft(TEST_ACTOR, { content: start.content, commerce: live, version: published.version });
    await storefrontDraftService.publish(TEST_ACTOR, restored.version);
  });

  it("saves, publishes and discards the storefront draft with version checks", async () => {
    const live = await storefrontService.getFull();
    const start = await storefrontDraftService.getDraft();
    const content = { ...start.content, heroHeadline: `Draft ${randomUUID()}` };
    const saved = await storefrontDraftService.saveDraft(TEST_ACTOR, { content, version: start.version });
    assert.equal(saved.version, start.version + 1);
    assert.equal(saved.hasUnpublishedChanges, true);
    assert.deepEqual((await storefrontService.getFull()).content, live.content);

    await expectAppError(
      () => storefrontDraftService.saveDraft(TEST_ACTOR, { content, version: start.version }),
      ERROR_CODES.VERSION_CONFLICT,
    );
    await expectAppError(() => storefrontDraftService.publish(TEST_ACTOR, start.version), ERROR_CODES.VERSION_CONFLICT);

    const published = await storefrontDraftService.publish(TEST_ACTOR, saved.version);
    assert.equal(published.hasUnpublishedChanges, false);
    assert.equal((await storefrontService.getFull()).content.heroHeadline, content.heroHeadline);

    const edited = await storefrontDraftService.saveDraft(TEST_ACTOR, {
      content: { ...content, heroHeadline: "Discard me" },
      version: published.version,
    });
    assert.equal(edited.hasUnpublishedChanges, true);
    const discarded = await storefrontDraftService.discard(TEST_ACTOR);
    assert.equal(discarded.hasUnpublishedChanges, false);
    assert.equal(discarded.content.heroHeadline, content.heroHeadline);
    assert.equal(
      await countRows("SELECT COUNT(*) FROM admin_audit_log WHERE entity_type = 'storefront' AND action LIKE 'storefront.%'"),
      4,
    );
  });
});
