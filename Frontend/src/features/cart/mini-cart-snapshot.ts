import "server-only";

import { PRODUCT_STATUS } from "@/constants/catalog";
import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { orderService } from "@/lib/api/orders";
import { paymentService } from "@/lib/api/payments";
import { paymentSentence } from "@/lib/payment-text";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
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
  paymentNote: string;
  currency: string;
};

/** Read-only view of the visitor's bag; never rewrites the cart cookie. */
export async function buildMiniCartSnapshot(): Promise<MiniCartSnapshot> {
  const [{ items, products }, commerce, payments] = await Promise.all([
    resolveAndPruneCart(),
    orderService.getCommerceSettings(),
    paymentService.displayOptions(),
  ]);
  const lines = items.flatMap((item): MiniCartLine[] => {
    const product = products.get(item.productId);
    if (!product || product.status !== PRODUCT_STATUS.PUBLISHED) {
      return [];
    }
    return [
      {
        productId: item.productId,
        title: product.title,
        image: product.images[0]?.url ?? null,
        quantity: item.quantity,
        size: item.size ?? null,
        color: item.color ?? null,
        customization: item.customization ?? null,
        lineTotal: product.effectivePrice * item.quantity,
      },
    ];
  });
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    ...calculateOrderTotals(subtotal, commerce),
    freeShippingNote: getFreeShippingNote(commerce),
    paymentNote: paymentSentence(payments),
    currency: commerce.currency,
  };
}
