import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { contactService } from "@/server/services/contact/contact.service";

export const definition: RouteDefinition = {
  method: "DELETE",
  path: "/admin/contact/:id",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_ORDERS");
  const params = parseSchema(z.object({ id: z.uuid() }), ctx.params);
  await contactService.remove(actor, params.id);
}
