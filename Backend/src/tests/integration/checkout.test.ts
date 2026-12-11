import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import { promisify } from "node:util";

import { closePool, pool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import {
  checkoutInput,
  countRows,
  expectAppError,
  insertProduct,
  outcomeOf,
  productStock,
  resetData,
} from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

const run = promisify(execFile);
// tsx's CLI run with this Node (the .bin shim cannot be spawned directly on Windows).
const TSX_CLI = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
const BURST_SCRIPT = path.join(process.cwd(), "src", "tests", "integration", "support", "checkout-burst.ts");

/** Outcomes a losing duplicate may see: the stored receipt, a still-running owner, or lock-timeout backpressure. */
const DUPLICATE_OUTCOMES = new Set(["replayed", ERROR_CODES.IDEMPOTENCY_IN_PROGRESS, ERROR_CODES.SERVICE_UNAVAILABLE]);

describe("checkout (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("100 parallel same-key checkouts across 4 processes create exactly one order and one decrement", async () => {
    const productId = await insertProduct({ stock: 50 });
    const key = randomUUID();
    const bursts = await Promise.all(
      Array.from({ length: 4 }, () => run(process.execPath, [TSX_CLI, BURST_SCRIPT, key, productId, "2", "25"], { env: process.env, timeout: 60_000 })),
    );
    const outcomes = bursts.flatMap((burst) => JSON.parse(burst.stdout) as string[]);
    assert.equal(outcomes.length, 100);
    assert.equal(outcomes.filter((outcome) => outcome === "created").length, 1, `outcomes: ${outcomes.join(",")}`);
    for (const outcome of outcomes.filter((item) => item !== "created")) {
      assert.ok(DUPLICATE_OUTCOMES.has(outcome), `unexpected duplicate outcome ${outcome}`);
    }
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order"), 1);
    assert.equal(await productStock(productId), 48);
  });

  it("rejects the same key with a different payload (409 IDEMPOTENCY_KEY_REUSED)", async () => {
    const productId = await insertProduct({ stock: 10 });
    const key = randomUUID();
    await checkout(checkoutInput([{ productId, quantity: 1 }]), null, key);
    const error = await expectAppError(
      () => checkout(checkoutInput([{ productId, quantity: 2 }]), null, key),
      ERROR_CODES.IDEMPOTENCY_KEY_REUSED,
    );
    assert.equal(error.statusCode, 409);
    assert.equal(await productStock(productId), 9);
  });

  it("replays the stored order after a lost response", async () => {
    const productId = await insertProduct({ stock: 10 });
    const key = randomUUID();
    const input = checkoutInput([{ productId, quantity: 3 }]);
    const first = await checkout(input, null, key);
    const second = await checkout(input, null, key);
    assert.equal(first.replayed, false);
    assert.equal(second.replayed, true);
    assert.equal(second.order.id, first.order.id);
    assert.equal(second.order.orderNumber, first.order.orderNumber);
    assert.match(first.order.orderNumber, /^MSF-\d{6}-[0-9A-HJKMNP-TV-Z]{6}$/);
    assert.equal(await productStock(productId), 7);
  });

  it("does not replay across principals with the same key", async () => {
    const productId = await insertProduct({ stock: 10 });
    const key = randomUUID();
    const input = checkoutInput([{ productId, quantity: 1 }]);
    await checkout(input, null, key);
    await expectAppError(() => checkout(input, randomUUID(), key), ERROR_CODES.IDEMPOTENCY_KEY_REUSED);
  });

  it("treats an expired key as new", async () => {
    const productId = await insertProduct({ stock: 10 });
    const key = randomUUID();
    const input = checkoutInput([{ productId, quantity: 1 }]);
    const first = await checkout(input, null, key);
    await pool.query("UPDATE idempotency_key SET expires_at = NOW() - INTERVAL '1 second' WHERE key_value = $1", [key]);
    const second = await checkout(checkoutInput([{ productId, quantity: 2 }]), null, key);
    assert.equal(second.replayed, false);
    assert.notEqual(second.order.id, first.order.id);
    assert.equal(await countRows("SELECT COUNT(*) FROM idempotency_key WHERE key_value = $1", [key]), 1);
    assert.equal(await productStock(productId), 7);
  });

  it("sells the last unit once when two checkouts compete; stock never goes negative", async () => {
    const productId = await insertProduct({ stock: 1 });
    const input = checkoutInput([{ productId, quantity: 1 }]);
    const outcomes = await Promise.all([
      outcomeOf(() => checkout(input, null, randomUUID())),
      outcomeOf(() => checkout(input, null, randomUUID())),
    ]);
    assert.deepEqual([...outcomes].sort(), ["OUT_OF_STOCK", "created"]);
    assert.equal(await productStock(productId), 0);
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order"), 1);
  });

  it("rolls back every line when one product is short (no partial reservation)", async () => {
    const plenty = await insertProduct({ stock: 10 });
    const scarce = await insertProduct({ stock: 1 });
    await expectAppError(
      () => checkout(checkoutInput([{ productId: plenty, quantity: 2 }, { productId: scarce, quantity: 2 }]), null, randomUUID()),
      ERROR_CODES.OUT_OF_STOCK,
    );
    assert.equal(await productStock(plenty), 10);
    assert.equal(await productStock(scarce), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM idempotency_key"), 0);
  });

  it("prices from the locked row in exact minor units and writes the outbox in the same transaction", async () => {
    const productId = await insertProduct({ stock: 10, price: "1999.99" });
    const { order } = await checkout(checkoutInput([{ productId, quantity: 3 }]), null, randomUUID());
    const row = await pool.query<{ subtotal: string; total: string; ok: boolean }>(
      `SELECT subtotal::text, total::text,
              total = subtotal - discount_amount + shipping_fee + tax_amount AS ok
       FROM sales_order WHERE id = $1`,
      [order.id],
    );
    assert.equal(row.rows[0]?.ok, true);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox WHERE aggregate_id = $1 AND status = 'pending'", [order.id]), 4);
  });
});
