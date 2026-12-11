import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/payments/settings",
};

export async function handler(ctx: RequestContext) {
  requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_INTEGRATIONS");
  return paymentSettingsService.view();
}
