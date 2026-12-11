import { parseSchema } from "@/lib/parse-schema";
import { savedReplySchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Add a saved reply. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/saved-replies",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const input = parseSchema(savedReplySchema, ctx.body);
  return supportConfigService.addSavedReply(input.title, input.body);
}
