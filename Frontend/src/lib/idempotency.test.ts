import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createIdempotencyKey, idempotencyKeySchema } from "@/lib/idempotency";

describe("idempotency key (contract #2)", () => {
  it("mints a fresh UUID v4 per intent", () => {
    const first = createIdempotencyKey();
    const second = createIdempotencyKey();
    assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notEqual(first, second);
  });

  it("does not derive the key from the payload", () => {
    const keys = new Set(Array.from({ length: 50 }, () => createIdempotencyKey()));
    assert.equal(keys.size, 50);
  });

  it("accepts only UUID v4 values from the form", () => {
    assert.equal(idempotencyKeySchema.safeParse(createIdempotencyKey()).success, true);
    assert.equal(idempotencyKeySchema.safeParse("a".repeat(64)).success, false);
    assert.equal(idempotencyKeySchema.safeParse("").success, false);
  });
});
