import { parseSchema } from "@/lib/parse-schema";
import { faqSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportConfigService } from "@/server/services/support/support-config.service";

/** Add or edit an FAQ answer. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/support/faq",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  return supportConfigService.saveFaq(parseSchema(faqSchema, ctx.body));
}
