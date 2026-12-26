import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cellText, editedStockMoved, stockCells, totalUnits, variantPayload, withOptions, withSavedKeys } from "./variantDraft";

const color = (name: string, key = name) => ({ key, name, hex: "#111111", imageUrl: null });
const saved = {
  stock: 10,
  unassignedStock: 2,
  variants: [
    { size: "M", color: "Black", stock: 4 },
    { size: "L", color: "Black", stock: 6 },
  ],
};
const draft = {
  stock: "10",
  sizes: ["M", "L"],
  colors: [color("Black")],
  variantStock: { tracked: true, edits: {} as Record<string, string>, returnsHandled: false },
};
const texts = (value: typeof draft, from: typeof saved | null = saved) =>
  Object.fromEntries(stockCells(value).map((cell) => [`${cell.size}${cell.color.name}`, cellText(value, from, cell)]));

describe("variant stock draft", () => {
  it("keeps the numbers when options are added, renamed and removed", () => {
    const added = withOptions(draft, saved, { sizes: ["M", "L", "XL"] });
    assert.deepEqual(texts(added), { MBlack: "4", LBlack: "6", XLBlack: "" });
    assert.deepEqual(texts({ ...added, colors: [color("Matte black", "Black")] }), { "MMatte black": "4", "LMatte black": "6", "XLMatte black": "" });
    const removed = withOptions(added, saved, { sizes: ["L", "XL"] });
    assert.equal(totalUnits(added, saved) - totalUnits(removed, saved), 4, "the editor asks before dropping these");
  });

  it("hands the numbers over when the last colour or size goes, and when the first comes", () => {
    const sizesOnly = withOptions(draft, saved, { colors: [] });
    assert.deepEqual(texts(sizesOnly), { M: "4", L: "6" });
    assert.deepEqual(texts(withOptions(sizesOnly, saved, { colors: [color("Red")] })), { MRed: "4", LRed: "6" });
    const single = withOptions(withOptions(sizesOnly, saved, { sizes: ["L"] }), saved, { sizes: [] });
    assert.equal(single.variantStock.tracked, false);
    assert.equal(single.stock, "6");
  });

  it("finds the saved numbers again when a colour was renamed and the form was edited during the save", () => {
    const sent = { ...draft, colors: [color("Navy", "Black")], variantStock: { ...draft.variantStock, edits: { '["M","Black"]': "9" } } };
    const typedMeanwhile = { ...sent, variantStock: { ...sent.variantStock, edits: { ...sent.variantStock.edits, '["L","Black"]': "7" } } };
    const after = { ...saved, stock: 15, variants: [{ size: "M", color: "Navy", stock: 9 }, { size: "L", color: "Navy", stock: 6 }] };
    const current = withSavedKeys(typedMeanwhile, sent);
    assert.deepEqual(texts(current, after), { MNavy: "9", LNavy: "7" });
    assert.equal(variantPayload(current, after).replacesStock, 0);
  });

  it("reports only typed numbers that changed on the server", () => {
    const edited = { ...draft, variantStock: { ...draft.variantStock, edits: { '["M","Black"]': "9" } } };
    const sold = (size: string) => ({ ...saved, variants: saved.variants.map((row) => (row.size === size ? { ...row, stock: row.stock - 1 } : row)) });
    assert.equal(editedStockMoved(edited, saved, sold("M")), true);
    assert.equal(editedStockMoved(edited, saved, sold("L")), false);
  });

  it("tells the API which saved number each typed one replaces", () => {
    const edited = { ...draft, colors: [color("Matte black", "Black")], variantStock: { tracked: true, edits: { '["M","Black"]': "9" }, returnsHandled: true } };
    assert.deepEqual(variantPayload(edited, saved), {
      stock: 15,
      variantStock: [
        { size: "M", color: "Matte black", stock: 9, from: saved.variants[0] },
        { size: "L", color: "Matte black", stock: 6, from: saved.variants[1] },
      ],
      replacesStock: 0,
      dismissUnassigned: 2,
    });
    assert.equal(variantPayload({ ...draft, sizes: ["L"] }, saved).replacesStock, 4);
    assert.equal(variantPayload(draft, { ...saved, variants: [] }).replacesStock, 10, "switching on replaces the single number");
    assert.equal(variantPayload({ ...draft, variantStock: { ...draft.variantStock, tracked: false } }, saved).variantStock, null);
  });
});
