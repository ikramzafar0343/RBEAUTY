import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { orderService } from "@/server/services/orders/order.service";

export const definition: RouteDefinition = {
  method: "PATCH",
  path: "/admin/orders/:id/tracking",
};

const trackingSchema = z.object({
  trackingNumber: z.string().trim().max(120),
  trackingUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2_000)]),
});

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_ORDERS");
  const params = parseSchema(z.object({ id: z.uuid() }), ctx.params);
  const body = parseSchema(trackingSchema, ctx.body);
  return orderService.updateTracking(actor, params.id, body.trackingNumber, body.trackingUrl);
}
