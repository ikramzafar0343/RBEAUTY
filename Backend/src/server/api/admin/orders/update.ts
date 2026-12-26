import { ORDER_STATUS, type OrderStatus } from "@/constants/order-status";
import { parseSchema } from "@/lib/parse-schema";
import { updateOrderStatusSchema } from "@/schemas/order";
import { productIdParamSchema } from "@/schemas/product";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { orderService } from "@/server/services/orders/order.service";
import { orderCancelService } from "@/server/services/orders/order-cancel.service";

/**
 * 409 INVALID_STATE_TRANSITION for a transition the order state machine does not allow; 409 CONFLICT
 * with an explanation when the card payment does not allow it.
 */
export const definition: RouteDefinition = {
  method: "PATCH",
  path: "/admin/orders/:id",
};

export async function handler(ctx: RequestContext) {
  const user = await authService.getUserFromSession(ctx.sessionToken);
  const actor = requirePermission(user, "MANAGE_ORDERS");
  const params = parseSchema(productIdParamSchema, ctx.params);
  const body = parseSchema(updateOrderStatusSchema, ctx.body);
  const status = body.status as OrderStatus;
  if (status !== ORDER_STATUS.CANCELLED) {
    return orderService.updateStatus(actor, params.id, status);
  }
  if (body.refund) {
    requirePermission(user, "REFUND_ORDERS");
  }
  return orderCancelService.cancel(actor, params.id, { refund: body.refund });
}
