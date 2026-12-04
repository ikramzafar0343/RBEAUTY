import "server-only";

import { cookies } from "next/headers";
import type { z } from "zod";

import { wishlistCookieName } from "@/constants/cookies";
import { clientCookieOptions, decodeSignedCookie, encodeSignedCookie } from "@/lib/signed-cookie";
import { wishlistStateSchema } from "@/schemas/order";

export type WishlistState = z.infer<typeof wishlistStateSchema>;

const WISHLIST_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

export async function readWishlist(): Promise<WishlistState> {
  const store = await cookies();
  return decodeSignedCookie(store.get(wishlistCookieName)?.value, wishlistStateSchema) ?? { ids: [] };
}

export async function writeWishlist(state: WishlistState): Promise<void> {
  const store = await cookies();
  store.set(wishlistCookieName, encodeSignedCookie(state), clientCookieOptions(WISHLIST_MAX_AGE_SECONDS));
}
