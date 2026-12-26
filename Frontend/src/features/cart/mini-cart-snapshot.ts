import "server-only";

import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { orderService } from "@/lib/api/orders";
import { resolveCart } from "@/lib/resolve-cart";
import type { LineCustomization } from "@/schemas/order";

export type MiniCartLine = {
  productId: string;
  title: string;
  image: string | null;
  quantity: number;
  size: string | null;
  color: string | null;
  customization: LineCustomization | null;
  lineTotal: number;
  /** Why the line cannot be ordered; null when it can. */
  problem: string | null;
};

export type MiniCartSnapshot = {
  lines: MiniCartLine[];
  count: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  taxLabel: string;
  total: number;
  freeShippingNote: string;
  currency: string;
};

/** Read-only view of the visitor's bag; never rewrites the cart cookie. */
export async function buildMiniCartSnapshot(): Promise<MiniCartSnapshot> {
  const [cart, commerce] = await Promise.all([resolveCart(), orderService.getCommerceSettings()]);
  const onSale = new Set(cart.items);
  const lines = cart.lines.map(({ item, product, problem }): MiniCartLine => ({
    productId: item.productId,
    title: product?.title ?? "Item no longer sold",
    image: product?.images[0]?.url ?? null,
    quantity: item.quantity,
    size: item.size ?? null,
    color: item.color ?? null,
    customization: item.customization ?? null,
    lineTotal: product && onSale.has(item) ? product.effectivePrice * item.quantity : 0,
    problem,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  return {
    lines,
    count: cart.count,
    ...calculateOrderTotals(subtotal, commerce),
    freeShippingNote: getFreeShippingNote(commerce),
    currency: commerce.currency,
  };
}
