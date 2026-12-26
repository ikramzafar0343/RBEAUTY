import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { productListQuerySchema } from "@/schemas/product";
import { pool } from "@/server/database/pool";
import { productService } from "@/server/services/products/product.service";
import { insertProduct, resetData } from "@/tests/integration/support/fixtures";

async function titles(query: Record<string, string>): Promise<{ titles: string[]; total: number | null }> {
  const result = await productService.list(productListQuerySchema.parse(query));
  return { titles: result.products.map((product) => product.title), total: result.pagination.total };
}

describe("product list: discounted prices, filters and totals", () => {
  before(async () => {
    await resetData();
    const rows: [string, string, string, string, number][] = [
      ["Clipper full price", "50.00", "0", "percentage", 4],
      ["Clipper half price", "80.00", "50", "percentage", 0],
      ["Clipper money off", "60.00", "35", "fixed", 2],
      ["Comb", "5.00", "0", "percentage", 9],
    ];
    for (const [title, price, discount, type, stock] of rows) {
      const id = await insertProduct({ stock, price });
      await pool.query("UPDATE product SET title = $2, discount = $3, discount_type = $4 WHERE id = $1", [id, title, discount, type]);
    }
  });

  after(async () => {
    await resetData();
    await pool.end();
  });

  it("sorts by the price the shopper pays", async () => {
    const asc = await titles({ sort: "price", order: "asc" });
    assert.deepEqual(asc.titles, ["Comb", "Clipper money off", "Clipper half price", "Clipper full price"]);
    const desc = await titles({ sort: "price", order: "desc" });
    assert.deepEqual(desc.titles, [...asc.titles].reverse());
  });

  it("filters by discounted price and stock", async () => {
    assert.deepEqual((await titles({ sort: "price", order: "asc", minPrice: "25", maxPrice: "40" })).titles, [
      "Clipper money off",
      "Clipper half price",
    ]);
    assert.deepEqual((await titles({ sort: "price", order: "asc", search: "clipper", stockStatus: "in-stock" })).titles, [
      "Clipper money off",
      "Clipper full price",
    ]);
  });

  it("reports the total of all pages", async () => {
    const page = await titles({ search: "clipper", limit: "2", page: "2" });
    assert.equal(page.titles.length, 1);
    assert.equal(page.total, 3);
  });
});
