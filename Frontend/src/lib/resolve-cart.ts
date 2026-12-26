import "server-only";

import { PRODUCT_STATUS } from "@/constants/catalog";
import { productService } from "@/lib/api/products";
import { bagLineLimit, bagLineProblem, unitsInBag } from "@/lib/bag-line";
import { type CartItem, readCart } from "@/lib/cart-cookie";
import type { SerializedProduct } from "@/types/product";

export type ResolvedLine = {
  item: CartItem;
  /** null when the product was deleted. */
  product: SerializedProduct | null;
  /** Why the line cannot be ordered as it is; null when it can. */
  problem: string | null;
  /** Highest quantity the line may have. */
  limit: number;
};

export type ResolvedCart = {
  /** Everything in the bag, including lines that can no longer be ordered. */
  lines: ResolvedLine[];
  /** Lines whose product is still on sale. */
  items: CartItem[];
  products: Map<string, SerializedProduct>;
  count: number;
  /** Lines saved on the account only, and lines that fitted nowhere (see `writeCart`). */
  more: number;
  lost: number;
};

/** The visitor's bag with current product data. Reads only: an unavailable line stays and is flagged. */
export async function resolveCart(): Promise<ResolvedCart> {
  const { items, more, lost } = await readCart();
  if (items.length === 0) {
    return { lines: [], items: [], products: new Map(), count: 0, more, lost };
  }
  const products = new Map((await productService.getByIds([...new Set(items.map((item) => item.productId))])).map((product) => [product.id, product]));
  const lines = items.map((item): ResolvedLine => {
    const product = products.get(item.productId);
    const total = product ? unitsInBag(items, product, item) : item.quantity;
    return {
      item,
      product: product ?? null,
      problem: bagLineProblem(product, item, total),
      limit: product ? bagLineLimit(product, item, total) : 0,
    };
  });
  return {
    lines,
    items: items.filter((item) => products.get(item.productId)?.status === PRODUCT_STATUS.PUBLISHED),
    products,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    more,
    lost,
  };
}
