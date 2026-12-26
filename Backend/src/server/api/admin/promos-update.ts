import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import { promoUpdateSchema } from "@/schemas/promo";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { promoService } from "@/server/services/promo/promo.service";

export const definition: RouteDefinition = {
  method: "PUT",
  path: "/admin/promos/:id",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_PRODUCTS");
  const params = parseSchema(z.object({ id: z.uuid() }), ctx.params);
  const body = parseSchema(promoUpdateSchema, ctx.body);
  return promoService.update(actor, params.id, body);
}
