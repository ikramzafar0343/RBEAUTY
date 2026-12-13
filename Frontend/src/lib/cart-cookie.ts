import "server-only";

import { cookies } from "next/headers";
import type { z } from "zod";

import { cartCookieName } from "@/constants/cookies";
import { syncAccountBag } from "@/lib/account-bag";
import { clientCookieOptions, decodeSignedCookie, encodeSignedCookie } from "@/lib/signed-cookie";
import { cartStateSchema } from "@/schemas/order";

export type CartState = z.infer<typeof cartStateSchema>;
export type CartItem = CartState["items"][number];

const CART_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export async function readCart(): Promise<CartState> {
  const store = await cookies();
  return decodeSignedCookie(store.get(cartCookieName)?.value, cartStateSchema) ?? { items: [] };
}

/** Server Actions / Route Handlers only — cookies cannot be written during render. */
export async function writeCart(state: CartState): Promise<void> {
  const store = await cookies();
  store.set(cartCookieName, encodeSignedCookie(state), clientCookieOptions(CART_MAX_AGE_SECONDS));
  await syncAccountBag(state);
}
