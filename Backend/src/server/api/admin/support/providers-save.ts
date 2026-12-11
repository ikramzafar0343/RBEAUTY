import { parseSchema } from "@/lib/parse-schema";
import { providerSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Add or edit an AI provider; the key is stored encrypted. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/providers",
};

export async function handler(ctx: RequestContext) {
  const staff = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return supportConfigService.saveProvider(staff, parseSchema(providerSchema, ctx.body));
}
