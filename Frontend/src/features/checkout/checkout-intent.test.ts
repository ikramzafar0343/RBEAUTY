import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { closeIntent, isOrderUnconfirmed, openIntent, subscribeIntent } from "@/features/checkout/checkout-intent";

function memoryStore() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

const HOUR = 60 * 60 * 1000;

describe("checkout intent", () => {
  it("does not write while reading, and wakes only for its own changes in another tab", () => {
    let writes = 0;
    const store = memoryStore();
    const counted = { ...store, setItem: (key: string, value: string) => { writes += 1; store.setItem(key, value); } };
    let onStorage: (event: { key: string | null }) => void = () => undefined;
    const fakeWindow = { localStorage: counted, addEventListener: (_: string, run: typeof onStorage) => { onStorage = run; }, removeEventListener: () => undefined };
    Object.defineProperty(globalThis, "window", { value: fakeWindow, configurable: true });
    try {
      isOrderUnconfirmed();
      const afterFirstRead = writes;
      isOrderUnconfirmed();
      isOrderUnconfirmed();
      assert.equal(writes, afterFirstRead);
      let woken = 0;
      const stop = subscribeIntent(() => { woken += 1; });
      onStorage({ key: "rbeauty:checkout-intent:probe" });
      onStorage({ key: "something-else" });
      assert.equal(woken, 0);
      onStorage({ key: "rbeauty:checkout-intent" });
      onStorage({ key: null });
      assert.equal(woken, 2);
      stop();
    } finally {
      Reflect.deleteProperty(globalThis, "window");
    }
  });

  it("reuses the key of an attempt without an answer, also after a reload or in another tab", () => {
    const store = memoryStore();
    assert.equal(openIntent("first", store, 0).key, "first");
    assert.equal(isOrderUnconfirmed(store, 1), true);
    assert.equal(openIntent("after-reload", store, 1).key, "first");
    closeIntent(store, 1);
    assert.equal(isOrderUnconfirmed(store, 1), false);
    assert.notEqual(openIntent("first", store, 1).key, "first", "a finished order's key is never used again");
    closeIntent(store, 1);
    assert.equal(openIntent("next-order", store, 2).key, "next-order");
  });

  it("keeps the earlier attempt open when the retry is refused", () => {
    const store = memoryStore();
    openIntent("first", store, 0);
    openIntent("first", store, 1).settle();
    assert.equal(isOrderUnconfirmed(store, 2), true, "a field error or rate limit says nothing about the first attempt");
    assert.equal(openIntent("after-reload", store, 3).key, "first");
  });

  it("does not call an order unconfirmed when the only attempt was refused", () => {
    const store = memoryStore();
    openIntent("first", store, 0).settle();
    assert.equal(isOrderUnconfirmed(store, 1), false);
    assert.equal(openIntent("after-reload", store, 2).key, "first");
  });

  it("ignores an intent older than an hour and unreadable values", () => {
    const store = memoryStore();
    openIntent("first", store, 0);
    assert.equal(isOrderUnconfirmed(store, HOUR), false);
    assert.equal(openIntent("later", store, HOUR).key, "later");
    store.setItem("rbeauty:checkout-intent", "{broken");
    assert.equal(openIntent("fresh", store, HOUR).key, "fresh");
  });
});
