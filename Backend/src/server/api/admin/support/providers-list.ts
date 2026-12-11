import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** AI providers (keys shown as last 4 only). */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/support/providers",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return supportConfigService.providers();
}
