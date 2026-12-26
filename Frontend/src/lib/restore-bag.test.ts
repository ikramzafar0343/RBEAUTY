import assert from "node:assert/strict";
import { test } from "node:test";

import { restoreBagLines } from "@/lib/restore-bag";

const line = (productId: string, quantity: number, size: string | null = null) => ({
  productId,
  quantity,
  size,
  color: null,
  colorHex: null,
  customization: null,
});

test("a cancelled order's lines return to an empty bag", () => {
  assert.deepEqual(restoreBagLines([], [line("a", 2, "M")]), [line("a", 2, "M")]);
});

test("restoring twice does not double the quantity", () => {
  const once = restoreBagLines([], [line("a", 2)]);
  assert.deepEqual(restoreBagLines(once, [line("a", 2)]), once);
});

test("items added since stay, and other sizes are separate lines", () => {
  const bag = [line("b", 1), line("a", 3, "S")];
  assert.deepEqual(restoreBagLines(bag, [line("a", 1, "S"), line("a", 1, "L")]), [line("b", 1), line("a", 3, "S"), line("a", 1, "L")]);
});

test("the bag never grows past its line limit", () => {
  const full = Array.from({ length: 50 }, (_, index) => line(`p${index}`, 1));
  assert.equal(restoreBagLines(full, [line("extra", 1)]).length, 50);
});
