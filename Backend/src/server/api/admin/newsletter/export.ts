import { parseSchema } from "@/lib/parse-schema";
import { adminNewsletterExportSchema } from "@/schemas/admin-newsletter";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { newsletterService } from "@/server/services/newsletter/newsletter.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/newsletter/export",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  return newsletterService.exportAdmin(parseSchema(adminNewsletterExportSchema, ctx.query).search);
}
