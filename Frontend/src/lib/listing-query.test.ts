import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasListingFilters, lastPageHref, listingHref } from "@/lib/listing-query";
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

  it("cleans and shortens the search words", () => {
    assert.equal(parseCollectionQuery({ q: "\u0000" })?.q, undefined);
    assert.equal(parseCollectionQuery({ q: "fa\u0000de" })?.q, "fa de");
    assert.equal(parseCollectionQuery({ q: "a".repeat(400) })?.q?.length, 80);
  });

  it("sends a page past the end to the last page", () => {
    const state = { q: "fade", sort: "price-asc" };
    assert.equal(lastPageHref("/search", state, 9, 3), "/search?q=fade&sort=price-asc&page=3");
    assert.equal(lastPageHref("/search", state, 2, 0), "/search?q=fade&sort=price-asc");
    assert.equal(lastPageHref("/search", state, 3, 3), null);
    assert.equal(lastPageHref("/search", state, 1, 0), null);
  });
});
