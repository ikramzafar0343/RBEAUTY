import { optionLabel, sameChoice, variantCombinations } from "@/constants/catalog";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import type { VariantStockInput } from "@/schemas/product";
import type { ProductRecord, ProductVariant } from "@/types/product";

type Options = { readonly sizes: readonly string[]; readonly colors: ReadonlyArray<{ readonly name: string }> };

type StockFields = {
  readonly stock?: number | undefined;
  readonly variantStock?: VariantStockInput[] | null | undefined;
  readonly replacesStock?: number | undefined;
};

function sum(variants: readonly ProductVariant[]): number {
  return variants.reduce((total, variant) => total + variant.stock, 0);
}

/** One quantity for exactly the combinations the product has: none missing, none extra. */
function assertComplete(rows: ReadonlyArray<{ size: string | null; color: string | null }>, options: Options): void {
  if (new Set(options.colors.map((color) => color.name)).size !== options.colors.length) {
    throw AppError.validation([{ field: "colors", message: "Give every colour its own name to keep stock per colour." }]);
  }
  const combinations = variantCombinations(options);
  const missing = combinations.find((choice) => !rows.some((row) => sameChoice(row, choice)));
  if (combinations.length === 0 || missing || rows.length !== combinations.length) {
    throw AppError.validation([
      {
        field: "variantStock",
        message: missing ? `Enter the stock of ${optionLabel(missing)}.` : "Enter one stock number for each size and colour.",
      },
    ]);
  }
}

/**
 * Stock of a product write. `existing` is read under the product row lock, so numbers the admin did not
 * change follow the sales made meanwhile, and numbers based on outdated stock are refused as a conflict.
 */
export function resolveStock(
  fields: StockFields,
  options: Options,
  existing: ProductRecord | undefined,
): { stock: number; variants: readonly ProductVariant[] } {
  const current = existing?.variants ?? [];
  if (fields.variantStock === undefined && current.length > 0) {
    if (fields.stock !== undefined && fields.stock !== existing?.stock) {
      throw AppError.validation([
        { field: "stock", message: "This product keeps stock per size and colour. Change it on the product page." },
      ]);
    }
    assertComplete(current, options);
    return { stock: sum(current), variants: current };
  }
  if (!fields.variantStock) {
    return { stock: fields.stock ?? existing?.stock ?? 0, variants: [] };
  }
  assertComplete(fields.variantStock, options);
  const kept = new Set<ProductVariant>();
  const variants = fields.variantStock.map(({ size, color, stock, from }): ProductVariant => {
    if (!from) {
      return { size, color, stock };
    }
    const now = current.find((variant) => sameChoice(variant, from));
    if (!now || kept.has(now) || (stock !== from.stock && now.stock !== from.stock)) {
      throw domainErrors.versionConflict("Stock");
    }
    kept.add(now);
    return { size, color, stock: stock === from.stock ? now.stock : stock };
  });
  // Stock that is not carried over is only dropped when the admin saw exactly this number.
  const dropped = current.length > 0 ? sum(current.filter((variant) => !kept.has(variant))) : (existing?.stock ?? 0);
  if (dropped !== (fields.replacesStock ?? 0)) {
    throw domainErrors.versionConflict("Stock");
  }
  return { stock: sum(variants), variants };
}
