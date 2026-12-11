import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Assistant and chat settings. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/support/settings",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  return supportConfigService.settings();
}
