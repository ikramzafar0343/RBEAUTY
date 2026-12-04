import { parseSchema } from "@/lib/parse-schema";
import { storefrontPublishSchema } from "@/schemas/storefront";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { storefrontDraftService } from "@/server/services/storefront/storefront-draft.service";

/** Copies the draft to the live storefront; 409 VERSION_CONFLICT when `version` is stale. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/storefront/publish",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  const body = parseSchema(storefrontPublishSchema, ctx.body);
  return storefrontDraftService.publish(actor, body.version);
}
