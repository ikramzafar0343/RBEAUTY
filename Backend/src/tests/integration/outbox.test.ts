import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { closePool, pool } from "@/server/database/pool";
import { runRetention } from "@/server/jobs/retention";
import { PermanentDeliveryError } from "@/server/notifications/delivery-error";
import { type OutboxSenders, processOutboxBatch } from "@/server/notifications/outbox-processor";
import { checkout } from "@/server/services/orders/checkout.service";
import { checkoutInput, countRows, insertProduct, resetData } from "@/tests/integration/support/fixtures";

const OPTIONS = { limit: 20, leaseSeconds: 30, sendTimeoutMs: 2_000 } as const;

type Counter = { email: string[]; whatsapp: string[] };

function countingSenders(counter: Counter, failure?: Error): OutboxSenders {
  return {
    email: {
      isConfigured: () => true,
      send: async (payload) => {
        counter.email.push(payload.to);
        if (failure) {
          throw failure;
        }
      },
    },
    whatsapp: {
      isConfigured: () => true,
      send: async (payload) => {
        counter.whatsapp.push(payload.to);
        if (failure) {
          throw failure;
        }
      },
    },
  };
}

async function placeOrder(): Promise<string> {
  const productId = await insertProduct({ stock: 5 });
  const { order } = await checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID());
  return order.id;
}

describe("outbox worker (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("delivers each order notification exactly once across two concurrent workers", async () => {
    const orderId = await placeOrder();
    const counter: Counter = { email: [], whatsapp: [] };
    const senders = countingSenders(counter);
    const results = await Promise.all([processOutboxBatch(senders, OPTIONS), processOutboxBatch(senders, OPTIONS)]);
    assert.equal(results.reduce((sum, result) => sum + result.claimed, 0), 4);
    assert.equal(counter.email.length + counter.whatsapp.length, 4);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox WHERE aggregate_id = $1 AND status = 'sent'", [orderId]), 4);
    const again = await processOutboxBatch(senders, OPTIONS);
    assert.equal(again.claimed, 0);
  });

  it("skips unconfigured channels without retrying", async () => {
    await placeOrder();
    const counter: Counter = { email: [], whatsapp: [] };
    const senders = countingSenders(counter);
    const result = await processOutboxBatch(
      { email: { ...senders.email, isConfigured: () => false }, whatsapp: { ...senders.whatsapp, isConfigured: () => false } },
      OPTIONS,
    );
    assert.equal(result.skipped, 4);
    assert.equal(counter.email.length + counter.whatsapp.length, 0);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox WHERE status = 'skipped'"), 4);
  });

  it("schedules a retry with backoff on a transient failure and dead-letters a permanent one", async () => {
    await placeOrder();
    const transient = await processOutboxBatch(countingSenders({ email: [], whatsapp: [] }, new Error("smtp down")), OPTIONS);
    assert.equal(transient.retried, 4);
    assert.equal(
      await countRows("SELECT COUNT(*) FROM outbox WHERE status = 'pending' AND attempts = 1 AND available_at > NOW() AND last_error IS NOT NULL"),
      4,
    );
    assert.equal((await processOutboxBatch(countingSenders({ email: [], whatsapp: [] }), OPTIONS)).claimed, 0);

    await pool.query("UPDATE outbox SET available_at = NOW()");
    const permanent = await processOutboxBatch(
      countingSenders({ email: [], whatsapp: [] }, new PermanentDeliveryError("invalid recipient")),
      OPTIONS,
    );
    assert.equal(permanent.dead, 4);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox WHERE status = 'dead' AND processed_at IS NOT NULL"), 4);
  });

  it("does not enqueue notifications when checkout rolls back", async () => {
    const productId = await insertProduct({ stock: 0 });
    await assert.rejects(checkout(checkoutInput([{ productId, quantity: 1 }]), null, randomUUID()));
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), 0);
  });

  it("retention prunes expired idempotency keys and old delivered outbox rows only", async () => {
    await placeOrder();
    await placeOrder();
    await processOutboxBatch(countingSenders({ email: [], whatsapp: [] }), OPTIONS);
    await pool.query("UPDATE idempotency_key SET expires_at = NOW() - INTERVAL '1 minute' WHERE key_value IN (SELECT key_value FROM idempotency_key LIMIT 1)");
    await pool.query(
      "UPDATE outbox SET processed_at = NOW() - INTERVAL '31 days' WHERE id IN (SELECT id FROM outbox WHERE status = 'sent' LIMIT 3)",
    );
    const result = await runRetention();
    assert.equal(result.skipped, undefined);
    assert.equal(result.idempotencyKeys, 1);
    assert.equal(result.deliveredOutbox, 3);
    assert.equal(await countRows("SELECT COUNT(*) FROM idempotency_key"), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), 5);
  });
});
