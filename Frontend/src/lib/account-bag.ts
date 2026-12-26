import "server-only";

import { cookies } from "next/headers";
import type { z } from "zod";

import { sessionCookieName } from "@/constants/cookies";
import { accountApi } from "@/lib/api/account";
import { log } from "@/lib/logger";
import { getShopperUser } from "@/lib/session";
import type { cartStateSchema } from "@/schemas/order";

type Bag = z.infer<typeof cartStateSchema>;

/** Staff share the session cookie but have no shop bag to keep. */
async function hasAccountBag(): Promise<boolean> {
  const store = await cookies();
  return Boolean(store.get(sessionCookieName)?.value) && Boolean(await getShopperUser());
}

function logFailure(event: string, error: unknown): void {
  log("warn", event, { err: error instanceof Error ? error.message : String(error) });
}

/** null when nobody is signed in or the bag cannot be read now. */
export async function readAccountBag(): Promise<Bag | null> {
  try {
    return (await hasAccountBag()) ? await accountApi.getBag() : null;
  } catch (error) {
    logFailure("account_bag_read_failed", error);
    return null;
  }
}

/**
 * A signed-in shopper's bag is also kept on their account, so it follows them to other devices.
 * The browser cookie stays the source the shop reads; "failed" means the account keeps its old copy.
 */
export async function syncAccountBag(state: Bag): Promise<"saved" | "failed" | "skipped"> {
  try {
    if (!(await hasAccountBag())) {
      return "skipped";
    }
    await accountApi.putBag(state);
    return "saved";
  } catch (error) {
    // The cookie already holds the change; a failed copy only means another device sees it later.
    logFailure("account_bag_sync_failed", error);
    return "failed";
  }
}
