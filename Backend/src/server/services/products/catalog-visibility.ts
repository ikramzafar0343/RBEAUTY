import { PRODUCT_STATUS } from "@/constants/catalog";
import { hasPermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";

/**
 * True when the caller may list draft/archived products. Only resolves the session when a
 * non-published status was actually requested, so public catalogue reads stay session-free.
 */
export async function canSeeUnpublishedProducts(sessionToken: string | undefined, status: string | undefined): Promise<boolean> {
  if (!status || status === PRODUCT_STATUS.PUBLISHED) {
    return false;
  }
  const user = await authService.getUserFromSession(sessionToken);
  return Boolean(
    user && (hasPermission(user.role, "MANAGE_INVENTORY") || hasPermission(user.role, "MANAGE_PRODUCTS")),
  );
}
