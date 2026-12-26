import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { categoryOptionsFor } from "@/features/admin/products/model/productDraft";

const collections = [
  { slug: "shears", label: "Shears", isActive: true },
  { slug: "capes", label: "Capes", isActive: false },
  { slug: "old", label: "Old", isActive: false },
];

describe("categoryOptionsFor", () => {
  it("offers active collections and marks assigned switched-off ones", () => {
    assert.deepEqual(categoryOptionsFor(collections, ["capes"]), [
      { slug: "shears", label: "Shears", inactive: false },
      { slug: "capes", label: "Capes", inactive: true },
    ]);
  });

  it("keeps an assigned collection the role cannot list", () => {
    assert.deepEqual(categoryOptionsFor([], ["capes-x"]), [{ slug: "capes-x", label: "capes-x", inactive: true }]);
  });
});
