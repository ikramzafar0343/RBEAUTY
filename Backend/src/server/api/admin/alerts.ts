import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requireAdmin } from "@/server/middleware/authorize";
import { getAdminAlerts } from "@/server/services/alerts/admin-alerts.service";
import { authService } from "@/server/services/auth/auth.service";

/** Counts for the admin menu badges and the "notifications not delivered" notice. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/alerts",
};

export async function handler(ctx: RequestContext) {
  const user = requireAdmin(await authService.getUserFromSession(ctx.sessionToken));
  return getAdminAlerts(user.role);
}
