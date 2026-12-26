import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { paginationSchema, searchText } from "@/schemas/common";
import { storefrontContentSchema } from "@/schemas/storefront";

describe("search text", () => {
  it("removes control characters, which PostgreSQL rejects", () => {
    assert.equal(searchText("\u0000", 80), "");
    assert.equal(searchText(" fa\u0000de\u001f\u007ftrim ", 80), "fa de trim");
    assert.equal(paginationSchema.parse({ search: "\u0000" }).search, "");
  });

  it("shortens long input instead of failing", () => {
    assert.equal(searchText("a".repeat(500), 80).length, 80);
    assert.equal(paginationSchema.parse({ search: "a".repeat(500) }).search?.length, 100);
    assert.equal(searchText("caf\u00e9 \u2702", 80), "caf\u00e9 \u2702");
  });
});

describe("saved shop phone", () => {
  const content = { heroHeadline: "", shopCategories: [], faqItems: [], megaMenus: {}, customTack: {} };

  it("must be empty or carry a readable country code", () => {
    assert.equal(storefrontContentSchema.safeParse({ ...content, supportPhone: "" }).success, true);
    assert.equal(storefrontContentSchema.safeParse({ ...content, supportPhone: "+1 301 555 0123" }).success, true);
    const rejected = storefrontContentSchema.safeParse({ ...content, supportPhone: "0300 1234567" });
    assert.equal(rejected.error?.issues[0]?.path[0], "supportPhone");
  });
});
