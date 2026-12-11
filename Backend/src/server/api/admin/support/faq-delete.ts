import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Delete an FAQ answer. */
export const definition: RouteDefinition = {
  method: "DELETE",
  path: "/admin/support/faq/:id",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  await supportConfigService.deleteFaq(id);
  return { ok: true };
}
