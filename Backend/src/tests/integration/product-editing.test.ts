import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";
import { productService } from "@/server/services/products/product.service";
import { checkoutInput, expectAppError, insertProduct, productStock, resetData, TEST_ACTOR } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

describe("product editing next to live sales (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(async () => {
    await pool.query("UPDATE product_category SET is_active = true WHERE slug = 'clippers-trimmers'");
    await closePool();
  });

  it("does not make an open product form stale when customers order or orders are cancelled", async () => {
    const productId = await insertProduct({ stock: 10 });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 3 }]), null, randomUUID());
    const saved = await productService.update(TEST_ACTOR, productId, { version: 1, title: "Renamed while selling" });
    assert.equal(saved.title, "Renamed while selling");
    assert.equal(saved.stock, 7, "stock the owner did not send keeps the sale");
    await orderCancelService.cancel(TEST_ACTOR, order.id);
    assert.equal((await productService.update(TEST_ACTOR, productId, { version: 2, price: 30 })).stock, 10);
  });

  it("refuses a typed stock value based on an outdated number", async () => {
    const productId = await insertProduct({ stock: 10 });
    await checkout(checkoutInput([{ productId, quantity: 4 }]), null, randomUUID());
    await expectAppError(
      () => productService.update(TEST_ACTOR, productId, { version: 1, stock: 12, expectedStock: 10 }),
      ERROR_CODES.VERSION_CONFLICT,
    );
    assert.equal(await productStock(productId), 6);
    assert.equal((await productService.update(TEST_ACTOR, productId, { version: 1, stock: 12, expectedStock: 6 })).stock, 12);
  });

  it("refuses a different stock number sent without the number it was based on", async () => {
    const productId = await insertProduct({ stock: 10 });
    await checkout(checkoutInput([{ productId, quantity: 4 }]), null, randomUUID());
    // A page from before the deploy still sends the stock it was loaded with.
    await expectAppError(
      () => productService.update(TEST_ACTOR, productId, { version: 1, title: "Old page", stock: 10 }),
      ERROR_CODES.VERSION_CONFLICT,
    );
    assert.equal(await productStock(productId), 6);
    assert.equal((await productService.update(TEST_ACTOR, productId, { version: 1, title: "Same number", stock: 6 })).stock, 6);
  });

  it("saves a product that sits in a switched-off collection, but does not add it to another one", async () => {
    const assigned = await insertProduct({ stock: 1 });
    await productService.update(TEST_ACTOR, assigned, { version: 1, category: "clippers-trimmers", categories: ["clippers-trimmers"] });
    const other = await insertProduct({ stock: 1 });
    await pool.query("UPDATE product_category SET is_active = false WHERE slug = 'clippers-trimmers'");
    const saved = await productService.update(TEST_ACTOR, assigned, {
      version: 2,
      title: "Still saves",
      category: "clippers-trimmers",
      categories: ["clippers-trimmers"],
    });
    assert.equal(saved.title, "Still saves");
    await expectAppError(
      () => productService.update(TEST_ACTOR, other, { version: 1, category: "clippers-trimmers", categories: ["clippers-trimmers"] }),
      ERROR_CODES.VALIDATION_FAILED,
    );
  });
});
