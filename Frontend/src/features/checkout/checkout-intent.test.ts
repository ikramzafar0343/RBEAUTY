import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { closeIntent, openIntent } from "@/features/checkout/checkout-intent";

function memoryStore() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

describe("checkout intent key", () => {
  it("keeps the first key until the outcome is known, also after a reload rendered a new one", () => {
    const store = memoryStore();
    assert.equal(openIntent("first", store), "first");
    assert.equal(openIntent("after-reload", store), "first");
    closeIntent(store);
    assert.equal(openIntent("next-order", store), "next-order");
  });

  it("uses the page's own key when storage is blocked", () => {
    assert.equal(openIntent("only", null), "only");
  });
});
