import { parseSchema } from "@/lib/parse-schema";
import { supportPollSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Visitor's chat and messages after an optional cursor (polling). */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/support/conversation",
};

export async function handler(ctx: RequestContext) {
  const { after } = parseSchema(supportPollSchema, ctx.query);
  return supportService.poll(visitorFrom(ctx), after);
}
