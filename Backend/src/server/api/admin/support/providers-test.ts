import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Send a test prompt and report the result. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/providers/:id/test",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  return supportConfigService.testProvider(id);
}
