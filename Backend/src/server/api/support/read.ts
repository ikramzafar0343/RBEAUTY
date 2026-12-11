import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Customer has seen the latest messages. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/read",
};

export async function handler(ctx: RequestContext) {
  return supportService.markRead(visitorFrom(ctx));
}
