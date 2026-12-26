import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mergeDraft } from "@/features/admin/products/model/mergeDraft";
import { draftFromProduct } from "@/features/admin/products/model/productDraft";

const base = { ...draftFromProduct(null), title: "Fade clipper", price: "50", stock: "10", highlights: ["Cordless"] };

describe("mergeDraft", () => {
  it("keeps typed fields and takes newer values for the rest", () => {
    const mine = { ...base, title: "Pro fade clipper", highlights: ["Cordless", "Quiet"] };
    const { draft, clashes } = mergeDraft(base, mine, { ...base, price: "45", stock: "7" });
    assert.equal(draft.title, "Pro fade clipper");
    assert.deepEqual(draft.highlights, ["Cordless", "Quiet"]);
    assert.equal(draft.price, "45");
    assert.equal(draft.stock, "7", "untouched stock follows the sales");
    assert.deepEqual(clashes, []);
  });

  it("names fields both sides changed and keeps what was typed", () => {
    const { draft, clashes } = mergeDraft(base, { ...base, price: "60", stock: "20" }, { ...base, price: "45", stock: "20" });
    assert.equal(draft.price, "60");
    assert.deepEqual(clashes, ["Price"]);
  });
});
