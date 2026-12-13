import type { z } from "zod";

import { sameCartLine } from "@/lib/cart-line";
import { type cartStateSchema,CHECKOUT_LIMITS } from "@/schemas/order";

type CartState = z.infer<typeof cartStateSchema>;

/** Bag lines from both sides; a line in both keeps the larger quantity (no double counting). */
export function mergeBags(local: CartState, saved: CartState): CartState {
  const items = local.items.map((item) => ({ ...item }));
  for (const line of saved.items) {
    const match = items.find((item) =>
      sameCartLine(item, {
        productId: line.productId,
        size: line.size ?? null,
        color: line.color ?? null,
        customization: line.customization ?? null,
      }),
    );
    if (match) {
      match.quantity = Math.max(match.quantity, line.quantity);
    } else {
      items.push({ ...line });
    }
  }
  return { items: items.slice(0, CHECKOUT_LIMITS.maxItems) };
}
