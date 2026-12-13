import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mergeBags } from "@/lib/bag-merge";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("mergeBags (browser bag + bag saved on the account)", () => {
  it("keeps lines from both sides", () => {
    const merged = mergeBags({ items: [{ productId: A, quantity: 1 }] }, { items: [{ productId: B, quantity: 2 }] });
    assert.deepEqual(
      merged.items.map((item) => [item.productId, item.quantity]),
      [
        [A, 1],
        [B, 2],
      ],
    );
  });

  it("takes the larger quantity for the same line instead of adding them up", () => {
    const merged = mergeBags(
      { items: [{ productId: A, quantity: 2, size: "M" }] },
      { items: [{ productId: A, quantity: 3, size: "M" }] },
    );
    assert.deepEqual(merged.items, [{ productId: A, quantity: 3, size: "M" }]);
  });

  it("treats a different size as a different line", () => {
    const merged = mergeBags(
      { items: [{ productId: A, quantity: 1, size: "M" }] },
      { items: [{ productId: A, quantity: 1, size: "L" }] },
    );
    assert.equal(merged.items.length, 2);
  });
});
