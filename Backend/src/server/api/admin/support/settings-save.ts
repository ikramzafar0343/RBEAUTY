import { parseSchema } from "@/lib/parse-schema";
import { supportSettingsSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Save chat settings (super admin). */
export const definition: RouteDefinition = {
  method: "PUT",
  path: "/admin/support/settings",
};

export async function handler(ctx: RequestContext) {
  const staff = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return supportConfigService.saveSettings(staff, parseSchema(supportSettingsSchema, ctx.body));
}
