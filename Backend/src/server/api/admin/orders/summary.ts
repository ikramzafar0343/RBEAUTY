import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { orderService } from "@/server/services/orders/order.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/orders/summary",
};

/** Sales period in days; left out = all time. */
const summaryQuerySchema = z.object({ days: z.enum(["7", "30", "90"]).transform(Number).optional() });

export async function handler(ctx: RequestContext) {
  await requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_ORDERS");
  return orderService.summarize(parseSchema(summaryQuerySchema, ctx.query).days ?? null);
}
