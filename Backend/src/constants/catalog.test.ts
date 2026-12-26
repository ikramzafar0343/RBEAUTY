import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { variantProblem } from "@/constants/catalog";

const shirt = { sizes: ["S", "M"], colors: [{ name: "Black" }] };
const plain = { sizes: [], colors: [] };

describe("variantProblem", () => {
  it("accepts what the product has", () => {
    assert.equal(variantProblem(shirt, { size: "M", color: "Black" }), null);
    assert.equal(variantProblem(plain, {}), null);
  });

  it("refuses sizes and colours the product does not have, and missing choices", () => {
    assert.match(variantProblem(shirt, { size: "XL", color: "Black" }) ?? "", /Size XL/);
    assert.match(variantProblem(shirt, { size: "M", color: "Pink" }) ?? "", /Pink/);
    assert.match(variantProblem(shirt, { color: "Black" }) ?? "", /Choose a size/);
    assert.match(variantProblem(shirt, { size: "M" }) ?? "", /Choose a color/);
    assert.match(variantProblem(plain, { size: "M" }) ?? "", /Size M/);
  });
});
