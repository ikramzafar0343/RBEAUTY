import "server-only";

import { redirect } from "next/navigation";

import { ADMIN_ROLES, hasAnyPermission, type Permission } from "@/constants/roles";
import { type AuthUser, getSessionUser } from "@/lib/session";

/**
 * Page/layout guard. No admin session → login. Signed in without the permission the backend
 * enforces for this screen → admin home (the nav already hides it, so this is a direct-URL case).
 */
export async function requireAdminPage(permissions: readonly Permission[] = []): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    redirect("/admin/login");
  }
  if (permissions.length > 0 && !hasAnyPermission(user.role, permissions)) {
    redirect("/admin");
  }
  return user;
}

export type AdminActionAccess = { ok: true; user: AuthUser } | { ok: false; error: string };

/**
 * Server Action guard mirroring the backend `requirePermission` / `requireAnyPermission` for the
 * same endpoint. An expired session redirects to login; a missing permission is a typed result.
 */
export async function authorizeAdminAction(permissions: readonly Permission[]): Promise<AdminActionAccess> {
  const user = await getSessionUser();
  if (!user || !ADMIN_ROLES.includes(user.role)) {
    redirect("/admin/login");
  }
  if (!hasAnyPermission(user.role, permissions)) {
    return { ok: false, error: "Your account doesn't have permission to do this." };
  }
  return { ok: true, user };
}
