import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema, supportUploadSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportAdminService } from "@/server/services/support/support-admin.service";

/** Staff file for a reply. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/conversations/:id/attachments",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  return supportAdminService.upload(id, parseSchema(supportUploadSchema, ctx.body));
}
