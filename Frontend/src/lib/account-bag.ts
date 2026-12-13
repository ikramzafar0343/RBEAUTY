import "server-only";

import { cookies } from "next/headers";
import type { z } from "zod";

import { sessionCookieName } from "@/constants/cookies";
import { accountApi } from "@/lib/api/account";
import { log } from "@/lib/logger";
import { getShopperUser } from "@/lib/session";
import type { cartStateSchema } from "@/schemas/order";

/**
 * A signed-in shopper's bag is also kept on their account, so it follows them to other devices.
 * The browser cookie stays the source the shop reads; the account copy is updated after it.
 */
export async function syncAccountBag(state: z.infer<typeof cartStateSchema>): Promise<void> {
  const store = await cookies();
  if (!store.get(sessionCookieName)?.value) {
    return;
  }
  try {
    // Staff share the session cookie but have no shop bag to keep.
    if (!(await getShopperUser())) {
      return;
    }
    await accountApi.putBag(state);
  } catch (error) {
    // The cookie already holds the change; a failed copy only means another device sees it later.
    log("warn", "account_bag_sync_failed", { err: error instanceof Error ? error.message : String(error) });
  }
}
