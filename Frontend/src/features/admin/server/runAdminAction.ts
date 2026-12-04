import "server-only";

import type { Permission } from "@/constants/roles";
import { actionOk,type ActionResult } from "@/features/admin/model/actionResult";
import type { AuthUser } from "@/lib/session";

import { toActionFailure } from "./actionFailure";
import { authorizeAdminAction } from "./adminSession";

/**
 * Shared Server Action pipeline: re-check the session and the permission the backend enforces for
 * this endpoint, run the work, and turn any failure into a typed, user-safe `ActionFailure`.
 * Redirects and other Next.js control-flow errors are re-thrown by `toActionFailure`.
 */
export async function runAdminAction<T>(
  permissions: readonly Permission[],
  operation: string,
  work: (user: AuthUser) => Promise<T>,
): Promise<ActionResult<T>> {
  const access = await authorizeAdminAction(permissions);
  if (!access.ok) {
    return { ok: false, error: access.error, kind: "permission" };
  }
  try {
    return actionOk(await work(access.user));
  } catch (error) {
    return toActionFailure(error, operation);
  }
}
