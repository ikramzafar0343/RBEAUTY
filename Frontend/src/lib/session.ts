import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { sessionCookieName } from "@/constants/cookies";
import { ADMIN_ROLES } from "@/constants/roles";
import { authApi, type AuthUser } from "@/lib/api/auth";
import { AppError } from "@/lib/app-error";

export type { AuthUser };

/** Current session (staff or customer), or null when there is none / it is no longer valid (401/403). Never cached across requests. */
export const getSessionUser = cache(async (): Promise<AuthUser | null> => {
  const store = await cookies();
  if (!store.get(sessionCookieName)?.value) {
    return null;
  }
  try {
    const result = await authApi.me();
    return result.user;
  } catch (error) {
    if (error instanceof AppError && (error.statusCode === 401 || error.statusCode === 403)) {
      return null;
    }
    throw error;
  }
});

/** True for store staff (admin, manager, staff): they use /admin, never the shop account. */
export function isStaff(user: AuthUser): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(user.role);
}

/**
 * The signed-in shopper, or null. The admin and the shop share one session cookie, so a staff
 * session counts as signed out on the shop side: no account, no saved bag, no checkout prefill.
 */
export async function getShopperUser(): Promise<AuthUser | null> {
  const user = await getSessionUser();
  return user && !isStaff(user) ? user : null;
}
