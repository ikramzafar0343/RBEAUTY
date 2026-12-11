import { parseSchema } from "@/lib/parse-schema";
import { orderIdParamSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { refundService } from "@/server/services/payments/refund.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/orders/:id/refunds",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_ORDERS");
  return refundService.list(parseSchema(orderIdParamSchema, ctx.params).id);
}
