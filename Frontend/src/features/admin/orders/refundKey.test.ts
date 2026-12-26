import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { refundAttemptFor } from "@/features/admin/orders/refundKey";

describe("refundAttemptFor", () => {
  it("keeps the key while the same refund is retried", () => {
    const first = refundAttemptFor(null, 12.5, () => "a");
    assert.deepEqual(first, { amount: 12.5, key: "a" });
    assert.equal(refundAttemptFor(first, 12.5, () => "b"), first);
  });

  it("uses a new key for another amount or after a known outcome", () => {
    assert.equal(refundAttemptFor({ amount: 12.5, key: "a" }, 20, () => "b").key, "b");
    assert.equal(refundAttemptFor(null, 12.5, () => "b").key, "b");
  });
});
