import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

import { cartCookieName } from "@/constants/cookies";
import { readAccountBag, syncAccountBag } from "@/lib/account-bag";
import { planBag } from "@/lib/bag-fit";
import { clientCookieOptions, decodeSignedCookie, encodeSignedCookie } from "@/lib/signed-cookie";
import { cartStateSchema, CHECKOUT_LIMITS } from "@/schemas/order";

const cartCookieSchema = cartStateSchema.extend({
  /** Lines that did not fit here and are kept on the shopper's account. */
  more: z.number().int().min(0).default(0),
  /** Lines of the last change that did not fit and are kept nowhere. */
  lost: z.number().int().min(0).default(0),
});

type CartCookie = z.output<typeof cartCookieSchema>;
export type CartState = z.infer<typeof cartStateSchema>;
export type CartItem = CartState["items"][number];

const CART_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
/** Browsers silently drop a cookie above 4096 bytes (name and attributes included). */
const MAX_COOKIE_BYTES = 3_900;

export async function readCart(): Promise<CartCookie> {
  const store = await cookies();
  const schema: z.ZodType<CartCookie> = cartCookieSchema;
  return decodeSignedCookie(store.get(cartCookieName)?.value, schema) ?? { items: [], more: 0, lost: 0 };
}

/** Whether the browser will keep a bag with these lines. */
export function fitsCartCookie(items: readonly CartItem[]): boolean {
  return items.length <= CHECKOUT_LIMITS.maxItems && encodeSignedCookie({ items, more: 99, lost: 99 }).length <= MAX_COOKIE_BYTES;
}

/**
 * The only way to change the bag. What does not fit in the browser stays on the account of a signed-in
 * shopper (`more`) or is reported (`lost`); the bag and checkout pages show both.
 * Server Actions / Route Handlers only — cookies cannot be written during render.
 */
export async function writeCart(state: CartState): Promise<void> {
  const previous = await readCart();
  const saved = previous.more > 0 ? await readAccountBag() : null;
  const { all, kept } = planBag({ next: state.items, previous: previous.items, saved: saved?.items ?? [], fits: fitsCartCookie });
  const accountItems = all.slice(0, CHECKOUT_LIMITS.maxItems);
  // The account holds lines that could not be read now: writing would delete them.
  const unread = previous.more > 0 && !saved;
  const sync = unread ? "skipped" : await syncAccountBag({ items: accountItems });
  const onAccount = sync === "saved" || sync === "failed";
  const cookie: CartCookie = {
    items: kept,
    more: unread ? previous.more : onAccount ? accountItems.length - kept.length : 0,
    lost: all.length - (onAccount ? accountItems.length : kept.length),
  };
  const store = await cookies();
  store.set(cartCookieName, encodeSignedCookie(cookie), clientCookieOptions(CART_MAX_AGE_SECONDS));
}
