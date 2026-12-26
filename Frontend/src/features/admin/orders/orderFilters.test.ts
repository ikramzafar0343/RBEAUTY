import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hasExtraFilters, parseOrderFilters, toApiFilters } from "@/features/admin/orders/orderFilters";

describe("parseOrderFilters", () => {
  it("reads every filter from the URL", () => {
    const filters = parseOrderFilters({ status: "shipped", q: " lopez ", payment: "paid", from: "2026-03-01", to: "2026-03-31" });
    assert.deepEqual(filters, { status: "shipped", q: "lopez", payment: "paid", from: "2026-03-01", to: "2026-03-31" });
    assert.equal(toApiFilters(filters).search, "lopez");
    assert.equal(hasExtraFilters(filters), true);
  });

  it("ignores values that are not valid", () => {
    const filters = parseOrderFilters({ status: "nope", payment: ["x", "paid"], from: "2026-02-31", to: "yesterday" });
    assert.deepEqual(filters, { status: undefined, q: "", payment: undefined, from: undefined, to: undefined });
    assert.equal(hasExtraFilters(filters), false);
  });
});
