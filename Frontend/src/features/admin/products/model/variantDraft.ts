import type { ProductVariant, SerializedProduct } from "@/types/product";

/** Stock per size/colour while editing. */
export type VariantStockDraft = {
  tracked: boolean;
  /** Only the numbers that were typed, by `cellKey`; the others keep following the saved stock. */
  edits: Record<string, string>;
  /** The owner has dealt with the returned units that fit no combination. */
  returnsHandled: boolean;
};

type Saved = Pick<SerializedProduct, "stock" | "variants" | "unassignedStock"> | null;
type Color = { key: string; name: string };
type Options = { sizes: string[]; colors: Color[] };
type StockDraft = Options & { stock: string; variantStock: VariantStockDraft };

/** `from`: the saved combination the number was edited from. */
export type VariantStockPayload = ProductVariant & { from: ProductVariant | null };

/** One combination; `size` and `color.key` are "" when the product has no sizes/no colours. */
export type StockCell = { key: string; size: string; color: Color };

const NO_COLOR: Color = { key: "", name: "" };

function cellKey(size: string, colorKey: string): string {
  return JSON.stringify([size, colorKey]);
}

export function stockCells({ sizes, colors }: Options): StockCell[] {
  if (sizes.length === 0 && colors.length === 0) {
    return [];
  }
  return (sizes.length > 0 ? sizes : [""]).flatMap((size) =>
    (colors.length > 0 ? colors : [NO_COLOR]).map((color) => ({ key: cellKey(size, color.key), size, color })),
  );
}

export function keepsVariantStock(draft: StockDraft): boolean {
  return draft.variantStock.tracked && stockCells(draft).length > 0;
}

/** Saved stock of a cell, also after its colour was renamed. */
export function savedVariant(saved: Saved, size: string, colorKey: string): ProductVariant | undefined {
  return saved?.variants.find((variant) => (variant.size ?? "") === size && (variant.color ?? "") === colorKey);
}

function textAt(draft: StockDraft, saved: Saved, size: string, colorKey: string): string {
  return draft.variantStock.edits[cellKey(size, colorKey)] ?? savedVariant(saved, size, colorKey)?.stock.toString() ?? "";
}

export function cellText(draft: StockDraft, saved: Saved, cell: StockCell): string {
  return textAt(draft, saved, cell.size, cell.color.key);
}

/** Units in stock with the draft saved as it is. */
export function totalUnits(draft: StockDraft, saved: Saved): number {
  return keepsVariantStock(draft)
    ? stockCells(draft).reduce((sum, cell) => sum + Number(cellText(draft, saved, cell)), 0)
    : Number(draft.stock);
}

/**
 * Draft after adding or removing a size/colour. Numbers of the remaining combinations stay. The first
 * size/colour takes over the numbers entered without one, and removing the last one hands them back.
 */
export function withOptions<T extends StockDraft>(draft: T, saved: Saved, next: Partial<Pick<T, "sizes" | "colors">>): T {
  const changed = { ...draft, ...next };
  if (!keepsVariantStock(draft)) {
    return changed;
  }
  const edits: Record<string, string> = {};
  const copy = (size: string, color: string, fromSize: string, fromColor: string) => {
    const text = textAt(draft, saved, fromSize, fromColor);
    if (text !== "") {
      edits[cellKey(size, color)] = text;
    }
  };
  const only = (values: string[]) => (values.length === 1 ? values[0] : undefined);
  const [oldSizes, newSizes] = [draft.sizes, changed.sizes];
  const [oldColors, newColors] = [draft.colors, changed.colors].map((colors) => colors.map((color) => color.key)) as [string[], string[]];
  const sizeFrom = oldSizes.length === 0 ? only(newSizes) : undefined;
  const colorFrom = oldColors.length === 0 ? only(newColors) : undefined;
  const cells = stockCells(changed);
  for (const cell of cells.length > 0 ? cells : [{ key: cellKey("", ""), size: "", color: NO_COLOR }]) {
    const fromSize = cell.size && cell.size === sizeFrom ? "" : cell.size || only(oldSizes) || "";
    const fromColor = cell.color.key && cell.color.key === colorFrom ? "" : cell.color.key || only(oldColors) || "";
    if (fromSize !== cell.size || fromColor !== cell.color.key) {
      copy(cell.size, cell.color.key, fromSize, fromColor);
    } else if (draft.variantStock.edits[cell.key] !== undefined) {
      edits[cell.key] = draft.variantStock.edits[cell.key] ?? "";
    }
  }
  return {
    ...changed,
    // Without sizes and colours there is one number again.
    ...(cells.length === 0 ? { stock: String(Number(edits[cellKey("", "")] ?? "0")) } : {}),
    variantStock: { ...draft.variantStock, tracked: cells.length > 0, edits },
  };
}

/** After a save: colours are known by the name that was `sent`, also in edits typed while it was running. */
export function withSavedKeys<T extends StockDraft>(draft: T, sent: Options): T {
  const savedKey = new Map(sent.colors.map((color) => [color.key, color.name.trim()]));
  const colors = draft.colors.map((color) => ({ ...color, key: savedKey.get(color.key) ?? color.key }));
  const edits = Object.fromEntries(
    Object.entries(draft.variantStock.edits).map(([key, text]) => {
      const [size = "", colorKey = ""] = JSON.parse(key) as string[];
      return [cellKey(size, savedKey.get(colorKey) ?? colorKey), text];
    }),
  );
  // A tick that was sent is done; units that come back later need a new one.
  return { ...draft, colors, variantStock: { ...draft.variantStock, edits, returnsHandled: false } };
}

/**
 * Text for the owner when stock behind a typed number changed (sold, returned, edited) on the server in the
 * meantime, else null. A new combination has no saved number: there the units it replaces count.
 */
export function stockClash(draft: StockDraft, before: Saved, latest: Saved): string | null {
  if (!keepsVariantStock(draft)) {
    return null;
  }
  const typed = stockCells(draft).filter((cell) => draft.variantStock.edits[cell.key] !== undefined);
  const moved = typed.some(
    ({ size, color }) => savedVariant(before, size, color.key)?.stock !== savedVariant(latest, size, color.key)?.stock,
  );
  const replacedMoved =
    typed.some(({ size, color }) => !savedVariant(before, size, color.key)) &&
    variantPayload(draft, before).replacesStock !== variantPayload(draft, latest).replacesStock;
  if (!moved && !replacedMoved) {
    return null;
  }
  const [was, now] = [before?.stock ?? 0, latest?.stock ?? 0];
  return was === now ? "Stock per size and colour" : `Stock per size and colour (${was} in stock before, ${now} now)`;
}

/** Draft on newer product data: "dealt with" covers only the returned units the owner saw when ticking it. */
export function withLatestReturns<T extends StockDraft>(draft: T, before: Saved, latest: Saved): T {
  return before?.unassignedStock === latest?.unassignedStock
    ? draft
    : { ...draft, variantStock: { ...draft.variantStock, returnsHandled: false } };
}

/** What the API needs to apply typed numbers without undoing sales made since the page was loaded. */
export function variantPayload(
  draft: StockDraft,
  saved: Saved,
): { stock: number; variantStock: VariantStockPayload[] | null; replacesStock: number; dismissUnassigned: number } {
  const dismissUnassigned = draft.variantStock.returnsHandled ? (saved?.unassignedStock ?? 0) : 0;
  const stock = totalUnits(draft, saved);
  if (!keepsVariantStock(draft)) {
    return { stock, variantStock: null, replacesStock: 0, dismissUnassigned };
  }
  const carried = new Set<ProductVariant>();
  const variantStock = stockCells(draft).map((cell) => {
    const from = savedVariant(saved, cell.size, cell.color.key);
    if (from) {
      carried.add(from);
    }
    return { size: cell.size || null, color: cell.color.name.trim() || null, stock: Number(cellText(draft, saved, cell)), from: from ?? null };
  });
  const replacesStock =
    saved && saved.variants.length > 0
      ? saved.variants.filter((variant) => !carried.has(variant)).reduce((sum, variant) => sum + variant.stock, 0)
      : (saved?.stock ?? 0);
  return { stock, variantStock, replacesStock, dismissUnassigned };
}
