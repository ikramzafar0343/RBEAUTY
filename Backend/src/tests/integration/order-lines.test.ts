import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { closePool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { checkoutInput, countRows, expectAppError, insertProduct, productStock, resetData } from "@/tests/integration/support/fixtures";
import { ERROR_CODES } from "@/types/api";

describe("items checked before an order is created", () => {
  beforeEach(resetData);
  after(closePool);

  it("names every line that cannot be bought and reserves nothing", async () => {
    const fine = await insertProduct({ stock: 5 });
    const draft = await insertProduct({ stock: 5, status: "draft" });
    const input = checkoutInput([{ productId: fine, quantity: 1 }, { productId: draft, quantity: 1 }, { productId: randomUUID(), quantity: 1 }]);
    const wrongSize = { ...input, items: input.items.map((item, index) => (index === 0 ? { ...item, size: "XXL" } : item)) };
    const error = await expectAppError(() => checkout(wrongSize, null, randomUUID()), ERROR_CODES.VALIDATION_FAILED);
    assert.equal(error.fields.length, 3);
    assert.match(error.fields[0]?.message ?? "", /Size XXL is not available/);
    assert.match(error.fields[1]?.message ?? "", /no longer sold/);
    assert.equal(await countRows("SELECT COUNT(*) FROM sales_order"), 0);
    assert.equal(await productStock(fine), 5);
  });
});
