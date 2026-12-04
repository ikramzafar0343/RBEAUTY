import { parseSchema } from "@/lib/parse-schema";
import { storefrontDraftSaveSchema } from "@/schemas/storefront";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";

/** Saves the draft only; 409 VERSION_CONFLICT when `version` is stale. */
export const definition: RouteDefinition = {
  method: "PUT",
  path: "/admin/storefront/draft",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  const body = parseSchema(storefrontDraftSaveSchema, ctx.body);
  return storefrontDraftService.saveDraft(actor, body);
}
