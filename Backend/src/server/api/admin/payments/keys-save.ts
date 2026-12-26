import { parseSchema } from "@/lib/parse-schema";
import { paymentKeysSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { savePaymentKeys } from "@/server/services/payments/payment-key-change.service";

export const definition: RouteDefinition = {
  method: "PUT",
  path: "/admin/payments/keys",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return savePaymentKeys(actor, parseSchema(paymentKeysSchema, ctx.body));
}
