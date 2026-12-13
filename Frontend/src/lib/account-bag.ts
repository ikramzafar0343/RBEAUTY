import "server-only";

import { cookies } from "next/headers";

import { sessionCookieName } from "@/constants/cookies";
import { accountApi } from "@/lib/api/account";
import type { CartState } from "@/lib/cart-cookie";
import { log } from "@/lib/logger";

/**
 * A signed-in shopper's bag is also kept on their account, so it follows them to other devices.
 * The browser cookie stays the source the shop reads; the account copy is updated after it.
 */
export async function syncAccountBag(state: CartState): Promise<void> {
  const store = await cookies();
  if (!store.get(sessionCookieName)?.value) {
    return;
  }
  try {
    await accountApi.putBag(state);
  } catch (error) {
    // The cookie already holds the change; a failed copy only means another device sees it later.
    log("warn", "account_bag_sync_failed", { err: error instanceof Error ? error.message : String(error) });
  }
}
