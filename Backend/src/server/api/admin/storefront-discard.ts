import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";

/** Resets the draft to the live storefront. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/storefront/discard",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  return storefrontDraftService.discard(actor);
}
