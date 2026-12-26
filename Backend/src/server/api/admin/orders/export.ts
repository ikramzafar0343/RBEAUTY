import { parseSchema } from "@/lib/parse-schema";
import { adminOrdersExportSchema } from "@/schemas/admin-orders";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { orderService } from "@/server/services/orders/order.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/orders/export",
};

/** Flat rows for the CSV download, with the same filters as the order list. */
export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_ORDERS");
  return orderService.exportAdmin(parseSchema(adminOrdersExportSchema, ctx.query));
}
