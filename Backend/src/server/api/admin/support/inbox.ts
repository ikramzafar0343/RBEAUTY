import { parseSchema } from "@/lib/parse-schema";
import { supportInboxQuerySchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { supportAdminService } from "@/server/services/support/support-admin.service";

/** Support inbox by tab, with search. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/support/conversations",
};

export async function handler(ctx: RequestContext) {
  const staff = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_SUPPORT");
  return supportAdminService.list(staff, parseSchema(supportInboxQuerySchema, ctx.query));
}
