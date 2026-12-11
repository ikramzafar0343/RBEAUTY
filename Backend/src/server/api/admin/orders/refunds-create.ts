import { parseSchema } from "@/lib/parse-schema";
import { orderIdParamSchema, refundRequestSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { refundService } from "@/server/services/payments/refund.service";

/** Full or partial Stripe refund; `requestKey` (UUID per click) makes retries safe. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/orders/:id/refunds",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "REFUND_ORDERS");
  const { id } = parseSchema(orderIdParamSchema, ctx.params);
  return refundService.create(actor, id, parseSchema(refundRequestSchema, ctx.body));
}
