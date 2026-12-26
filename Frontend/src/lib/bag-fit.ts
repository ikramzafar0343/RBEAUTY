import type { z } from "zod";

import { sameCartLine } from "@/lib/cart-line";
import { type cartStateSchema, CHECKOUT_LIMITS } from "@/schemas/order";

type Item = z.infer<typeof cartStateSchema>["items"][number];

function linesNotIn(lines: readonly Item[], others: readonly Item[]): Item[] {
  return lines.filter(
    ({ productId, size, color, customization }) =>
      !others.some((other) =>
        sameCartLine(other, { productId, size: size ?? null, color: color ?? null, customization: customization ?? null }),
      ),
  );
}

/**
 * Splits a bag into what this browser can hold (`kept`) and the whole of it (`all`, for the account).
 * `saved` is the account's bag when it held more than `previous`, the browser's bag before this change:
 * those lines are carried along and move into the browser as soon as there is room.
 */
export function planBag(input: {
  next: readonly Item[];
  previous: readonly Item[];
  saved: readonly Item[];
  fits: (items: readonly Item[]) => boolean;
}): { all: Item[]; kept: Item[] } {
  const hidden = linesNotIn(input.saved, input.previous);
  const all = [...input.next, ...linesNotIn(hidden, input.next)];
  let kept = all.slice(0, CHECKOUT_LIMITS.maxItems);
  while (kept.length > 0 && !input.fits(kept)) {
    kept = kept.slice(0, -1);
  }
  return { all, kept };
}
