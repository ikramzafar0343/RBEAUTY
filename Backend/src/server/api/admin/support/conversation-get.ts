import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema, supportPollSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportAdminService } from "@/server/services/support/support-admin.service";

/** One conversation with messages (and internal notes) after a cursor. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/support/conversations/:id",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  const { after } = parseSchema(supportPollSchema, ctx.query);
  return supportAdminService.get(id, after);
}
