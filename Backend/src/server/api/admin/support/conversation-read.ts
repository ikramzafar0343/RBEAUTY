import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportAdminService } from "@/server/services/support/support-admin.service";

/** Staff has seen the latest customer messages. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/conversations/:id/read",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  return supportAdminService.markRead(id);
}
