import type { RouteDefinition } from "@/server/http/load-routes";
import { supportService } from "@/server/services/support/support.service";

/** Public chat widget settings (on/off, greeting, quick replies). */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/support/config",
};

export async function handler() {
  return supportService.config();
}
