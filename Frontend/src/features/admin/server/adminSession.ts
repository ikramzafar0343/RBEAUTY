import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { ADMIN_ROLES, hasAnyPermission, type Permission } from "@/constants/roles";
import type { ActionFailure } from "@/features/admin/model/actionResult";
import { adminLoginHref, safeAdminPath } from "@/features/admin/model/returnPath";
import { toPublicPath } from "@/lib/public-path";
import { type AuthUser, getSessionUser } from "@/lib/session";

import { sessionExpired } from "./actionFailure";

/**
 * Page/layout guard. No admin session → login, which returns to the requested page. Signed in without the permission the backend
 * enforces for this screen → admin home (the nav already hides it, so this is a direct-URL case).
 */
export async function requireAdminPage(permissions: readonly Permission[] = []): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    const incoming = await headers();
    const requested = `${toPublicPath(incoming.get("x-request-path") ?? "")}${incoming.get("x-request-search") ?? ""}`;
    redirect(adminLoginHref(safeAdminPath(requested)));
  }
  if (permissions.length > 0 && !hasAnyPermission(user.role, permissions)) {
    redirect("/admin");
  }
  return user;
}

export type AdminActionAccess = { ok: true; user: AuthUser } | { ok: false; failure: ActionFailure };

/**
 * Server Action guard mirroring the backend `requirePermission` / `requireAnyPermission` for the
 * same endpoint. Both an expired session and a missing permission are typed results: redirecting
 * here would throw away the form the user was saving.
 */
export async function authorizeAdminAction(permissions: readonly Permission[]): Promise<AdminActionAccess> {
  const user = await getSessionUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    return { ok: false, failure: sessionExpired() };
  }
  if (!hasAnyPermission(user.role, permissions)) {
    return {
      ok: false,
      failure: { ok: false, error: "Your account doesn't have permission to do this.", kind: "permission" },
    };
  }
  return { ok: true, user };
}
