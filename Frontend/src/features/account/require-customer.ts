import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/session";

/**
 * The signed-in shopper, or a redirect to sign-in that brings them back afterwards: to the page
 * actually requested (set by the proxy) when it is an account page, else to `fallback`.
 */
export async function requireCustomer(fallback = "/account") {
  const user = await getSessionUser();
  if (!user) {
    const requested = (await headers()).get("x-request-path") ?? "";
    const returnTo = requested === "/account" || requested.startsWith("/account/") ? requested : fallback;
    redirect(`/account/login?next=${encodeURIComponent(returnTo)}`);
  }
  return user;
}
