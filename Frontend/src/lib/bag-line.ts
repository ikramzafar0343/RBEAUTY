import { PRODUCT_STATUS, variantProblem } from "@/constants/catalog";
import { CHECKOUT_LIMITS } from "@/schemas/order";
import type { SerializedProduct } from "@/types/product";

type Choice = { readonly quantity: number; readonly size?: string | null | undefined; readonly color?: string | null | undefined };

type SaleState = Pick<SerializedProduct, "status" | "stock" | "sizes" | "colors">;

/** Highest quantity this line may have. `inBag` is the product's total over all its sizes and colours. */
export function bagLineLimit(product: SaleState, line: Choice, inBag: number): number {
  return Math.max(0, Math.min(CHECKOUT_LIMITS.maxQuantity, product.stock - (inBag - line.quantity)));
}

/** Why this bag line cannot be ordered as it is, or null when it can. */
export function bagLineProblem(product: SaleState | undefined, line: Choice, inBag: number): string | null {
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
  if (inBag > product.stock) {
    return `Only ${product.stock} left${inBag > line.quantity ? " across all sizes and colors" : ""}. Lower the quantity to check out.`;
  }
  return null;
}
