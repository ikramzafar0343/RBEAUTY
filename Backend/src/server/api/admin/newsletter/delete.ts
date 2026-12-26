import { parseSchema } from "@/lib/parse-schema";
import { adminNewsletterIdSchema } from "@/schemas/admin-newsletter";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { newsletterService } from "@/server/services/newsletter/newsletter.service";

export const definition: RouteDefinition = {
  method: "DELETE",
  path: "/admin/newsletter/:id",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_CMS");
  await newsletterService.remove(actor, parseSchema(adminNewsletterIdSchema, ctx.params).id);
}
