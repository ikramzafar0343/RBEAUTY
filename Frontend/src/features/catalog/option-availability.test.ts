import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { colorForSize, optionAvailability } from "@/features/catalog/option-availability";

const product = {
  stock: 3,
  sizes: ["S", "M", "L"],
  colors: [{ name: "Black" }, { name: "Red" }],
  variants: [
    { size: "S", color: "Black", stock: 0 },
    { size: "S", color: "Red", stock: 0 },
    { size: "M", color: "Black", stock: 2 },
    { size: "M", color: "Red", stock: 0 },
    { size: "L", color: "Black", stock: 0 },
    { size: "L", color: "Red", stock: 1 },
  ],
};

describe("product options", () => {
  it("switches off what is sold out and says so", () => {
    assert.deepEqual(optionAvailability(product, "M"), {
      soldOutSizes: ["S"],
      soldOutColors: ["Red"],
      note: "Sold out: S. Sold out in M: Red.",
    });
  });

  it("keeps every combination in stock reachable: choosing L from M / Black selects Red", () => {
    assert.equal(colorForSize(product, "L", "Black"), "Red");
    assert.equal(colorForSize(product, "M", "Black"), "Black");
  });

  it("switches nothing off when the product keeps one stock number", () => {
    const plain = { ...product, variants: [] };
    assert.deepEqual(optionAvailability(plain, "M"), { soldOutSizes: [], soldOutColors: [], note: null });
    assert.equal(colorForSize(plain, "L", "Black"), "Black");
  });
});
