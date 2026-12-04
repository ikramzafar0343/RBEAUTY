import type { SerializedProduct } from "@/types/product";

/** Out of stock, or at/below the product's own low-stock threshold. */
export function isLowStock(product: Pick<SerializedProduct, "stock" | "lowStockThreshold">): boolean {
  return product.stock <= 0 || product.stock <= product.lowStockThreshold;
}
