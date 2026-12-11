import { parseSchema } from "@/lib/parse-schema";
import { staffReplySchema, supportIdParamSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportAdminService } from "@/server/services/support/support-admin.service";

/** Staff reply or internal note. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/conversations/:id/messages",
};

export async function handler(ctx: RequestContext) {
  const staff = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  return supportAdminService.reply(staff, id, parseSchema(staffReplySchema, ctx.body));
}
