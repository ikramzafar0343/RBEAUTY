import { parseSchema } from "@/lib/parse-schema";
import { paymentMethodsSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";

export const definition: RouteDefinition = {
  method: "PUT",
  path: "/admin/payments/methods",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return paymentSettingsService.setMethods(actor, parseSchema(paymentMethodsSchema, ctx.body));
}
