import { choiceStock, optionLabel, PRODUCT_STATUS, sameChoice, variantProblem } from "@/constants/catalog";
import { CHECKOUT_LIMITS } from "@/schemas/order";
import type { SerializedProduct } from "@/types/product";

type Choice = { readonly size?: string | null | undefined; readonly color?: string | null | undefined };
type Line = Choice & { readonly quantity: number };

type SaleState = Pick<SerializedProduct, "status" | "stock" | "sizes" | "colors" | "variants">;

/** Units in the bag that come out of the same stock as `choice`: its combination, or the whole product. */
export function unitsInBag(
  items: ReadonlyArray<Line & { readonly productId: string }>,
  product: Pick<SerializedProduct, "id" | "variants">,
  choice: Choice,
): number {
  return items
    .filter((item) => item.productId === product.id && (product.variants.length === 0 || sameChoice(item, choice)))
    .reduce((sum, item) => sum + item.quantity, 0);
}

/** Highest quantity this line may have. `inBag`: see `unitsInBag`. */
export function bagLineLimit(product: SaleState, line: Line, inBag: number): number {
  return Math.max(0, Math.min(CHECKOUT_LIMITS.maxQuantity, choiceStock(product, line) - (inBag - line.quantity)));
}

/** Why this bag line cannot be ordered as it is, or null when it can. */
export function bagLineProblem(product: SaleState | undefined, line: Line, inBag: number): string | null {
  if (product?.status !== PRODUCT_STATUS.PUBLISHED) {
    return "No longer sold. Remove it to check out.";
  }
  if (product.stock < 1) {
    return "Sold out. Remove it to check out.";
  }
  const variant = variantProblem(product, line);
  if (variant) {
    return `${variant} Remove it, then add it again from the product page.`;
  }
  const stock = choiceStock(product, line);
  const tracked = product.variants.length > 0;
  if (stock < 1) {
    return `${optionLabel(line)} is sold out. Remove it to check out.`;
  }
  if (inBag > stock) {
    const where = tracked ? ` in ${optionLabel(line)}` : inBag > line.quantity ? " across all sizes and colors" : "";
    return `Only ${stock} left${where}. Lower the quantity to check out.`;
  }
  return null;
}
