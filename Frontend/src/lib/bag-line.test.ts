import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bagLineLimit, bagLineProblem } from "@/lib/bag-line";

const product = { status: "published", stock: 5, sizes: ["M"], colors: [] };
const line = { quantity: 2, size: "M" };

describe("bag line checks", () => {
  it("passes a line that can be ordered", () => {
    assert.equal(bagLineProblem(product, line, 2), null);
  });

  it("names the reason a line cannot be ordered", () => {
    assert.match(bagLineProblem(undefined, line, 2) ?? "", /No longer sold/);
    assert.match(bagLineProblem({ ...product, status: "draft" }, line, 2) ?? "", /No longer sold/);
    assert.match(bagLineProblem({ ...product, stock: 0 }, line, 2) ?? "", /Sold out/);
    assert.match(bagLineProblem({ ...product, stock: 1 }, line, 2) ?? "", /Only 1 left\./);
    assert.match(bagLineProblem({ ...product, stock: 3 }, line, 4) ?? "", /Only 3 left across all sizes/);
    assert.match(bagLineProblem({ ...product, sizes: ["L"] }, line, 2) ?? "", /Size M is not available/);
  });

  it("limits a line to 20 and to the stock other lines leave", () => {
    assert.equal(bagLineLimit({ ...product, stock: 100 }, line, 2), 20);
    assert.equal(bagLineLimit(product, line, 4), 3);
    assert.equal(bagLineLimit({ ...product, stock: 1 }, line, 4), 0);
  });
});
