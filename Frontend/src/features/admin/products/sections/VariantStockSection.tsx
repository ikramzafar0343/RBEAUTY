"use client";

import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Input } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";
import type { SerializedProduct } from "@/types/product";

import type { ProductSectionProps } from "../model/productDraft";
import { cellText, keepsVariantStock, savedVariant, type StockCell, stockCells, totalUnits } from "../model/variantDraft";

const MAX_DIGITS = 6;

/** One stock number per size/colour. Optional: products without it keep the single "Quantity in stock". */
export function VariantStockSection({ draft, errors, update, product }: ProductSectionProps & { product: SerializedProduct | null }) {
  const cells = stockCells(draft);
  const returned = product?.unassignedStock ?? 0;
  if (cells.length === 0 && returned === 0) {
    return null;
  }
  const tracked = keepsVariantStock(draft);
  const total = totalUnits(draft, product);
  const switchingOn = tracked && product !== null && product.variants.length === 0;

  const toggle = (next: boolean) => {
    if (!next) {
      update("stock", String(total));
    }
    update("variantStock", (current) => ({ ...current, tracked: next }));
  };
  const type = (cell: StockCell, value: string) =>
    update("variantStock", (current) => ({
      ...current,
      edits: { ...current.edits, [cell.key]: value.replace(/\D/g, "").slice(0, MAX_DIGITS) },
    }));

  const input = (cell: StockCell) => {
    const id = `variant-stock-${cell.key}`;
    const name = cell.color.name.trim() || (cell.color.key ? "Unnamed colour" : "");
    const text = cellText(draft, product, cell);
    const now = savedVariant(product, cell.size, cell.color.key)?.stock;
    return (
      <div key={cell.key} className="flex min-w-0 flex-col gap-1">
        <label htmlFor={id} className="truncate text-[12.5px] text-(--a-fg-2)">
          <span className={name && cell.size ? "sr-only" : undefined}>{cell.size} </span>
          {name}
        </label>
        <Input id={id} inputMode="numeric" placeholder="0" value={text} onChange={(event) => type(cell, event.target.value)} className="tabular-nums" />
        {now !== undefined && now !== Number(text) ? <span className="text-[12px] text-(--a-fg-3)">Now {now}</span> : null}
      </div>
    );
  };
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4";
  const bySize = draft.sizes.length > 0 && draft.colors.length > 0;

  return (
    <Card aria-labelledby="product-variant-stock-heading">
      <CardHeader id="product-variant-stock-heading" title="Stock per size and colour" />
      <CardBody className="flex flex-col gap-5">
        {cells.length > 0 ? (
          <Switch
            id="product-track-variants"
            checked={tracked}
            onCheckedChange={toggle}
            label="Count each size and colour separately"
            description="Shoppers then can't order a size or colour that is sold out."
          />
        ) : null}
        {switchingOn && product.stock > 0 ? (
          <p className="text-[13px] text-(--a-fg-2)">There are {product.stock} in stock now. Enter how many of each you have.</p>
        ) : null}
        {tracked && bySize
          ? draft.sizes.map((size) => (
              <fieldset key={size}>
                <legend className="mb-2 text-[13.5px] font-medium">{size}</legend>
                <div className={grid}>{cells.filter((cell) => cell.size === size).map(input)}</div>
              </fieldset>
            ))
          : null}
        {tracked && !bySize ? <div className={grid}>{cells.map(input)}</div> : null}
        {errors.variantStock ? (
          <p role="alert" className="text-[12.5px] text-(--a-danger)">
            {errors.variantStock}
          </p>
        ) : null}
        {tracked ? (
          <p className="text-[13.5px]" aria-live="polite">
            Total in stock: <strong className="font-semibold tabular-nums">{total}</strong>
          </p>
        ) : null}
        {returned > 0 ? (
          <div className="flex flex-col gap-2.5 rounded-[10px] border border-(--a-warning) bg-(--a-warning-soft) p-3.5">
            <p className="text-[13px]">
              {returned === 1 ? "1 unit" : `${returned} units`} came back from cancelled orders in a size or colour this product no longer has.
              Not counted in the stock above. Add what you can still sell, then tick the box.
            </p>
            <label className="flex items-center gap-2 text-[13px] font-medium">
              <input
                type="checkbox"
                className="size-4"
                checked={draft.variantStock.returnsHandled}
                onChange={(event) => {
                  const returnsHandled = event.target.checked;
                  update("variantStock", (current) => ({ ...current, returnsHandled }));
                }}
              />
              I have dealt with these units
            </label>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
