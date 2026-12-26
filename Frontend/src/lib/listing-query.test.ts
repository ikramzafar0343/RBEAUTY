import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasListingFilters, listingHref } from "@/lib/listing-query";
import { parseCollectionQuery } from "@/lib/route-params";

describe("listing links", () => {
  it("keep search, sort and filters, and drop page 1", () => {
    const state = { q: "fade & trim", sort: "price-asc", min: 10, stock: "in" as const };
    assert.equal(listingHref("/search", state, 1), "/search?q=fade+%26+trim&sort=price-asc&min=10&stock=in");
    assert.equal(listingHref("/search", state, 3), "/search?q=fade+%26+trim&sort=price-asc&min=10&stock=in&page=3");
    assert.equal(listingHref("/collections/all", {}), "/collections/all");
  });
});

describe("parseCollectionQuery", () => {
  it("treats fields left empty in the filter form as not set", () => {
    const parsed = parseCollectionQuery({ q: "", min: "", max: "25", sort: "newest" });
    assert.ok(parsed);
    assert.equal(parsed.min, undefined);
    assert.equal(parsed.max, 25);
    assert.equal(hasListingFilters(parsed), true);
  });

  it("rejects malformed values", () => {
    assert.equal(parseCollectionQuery({ min: "-5" }), null);
    assert.equal(parseCollectionQuery({ page: ["1", "2"] }), null);
  });
});
