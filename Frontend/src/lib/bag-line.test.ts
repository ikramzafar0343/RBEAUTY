import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bagLineLimit, bagLineProblem, unitsInBag } from "@/lib/bag-line";

const product = { status: "published", stock: 5, sizes: ["M"], colors: [], variants: [] };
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

  it("checks the chosen combination when stock is kept per size and colour", () => {
    const variants = [
      { size: "M", color: null, stock: 0 },
      { size: "L", color: null, stock: 2 },
    ];
    const tracked = { ...product, id: "p", sizes: ["M", "L"], stock: 2, variants };
    const large = { quantity: 2, size: "L" };
    assert.match(bagLineProblem(tracked, line, 2) ?? "", /^M is sold out/);
    assert.equal(bagLineProblem(tracked, large, 2), null);
    assert.match(bagLineProblem(tracked, large, 3) ?? "", /Only 2 left in L\./);
    assert.equal(bagLineLimit(tracked, large, 3), 1);
    const items = [{ productId: "p", ...line }, { productId: "p", ...large }];
    assert.equal(unitsInBag(items, tracked, large), 2);
    assert.equal(unitsInBag(items, { id: "p", variants: [] }, large), 4);
  });

  it("limits a line to 20 and to the stock other lines leave", () => {
    assert.equal(bagLineLimit({ ...product, stock: 100 }, line, 2), 20);
    assert.equal(bagLineLimit(product, line, 4), 3);
    assert.equal(bagLineLimit({ ...product, stock: 1 }, line, 4), 0);
  });
});
