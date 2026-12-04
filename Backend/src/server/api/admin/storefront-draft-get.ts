import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/storefront/draft",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  return storefrontDraftService.getDraft();
}
