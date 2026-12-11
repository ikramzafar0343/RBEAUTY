import { parseSchema } from "@/lib/parse-schema";
import { supportPollSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Customer ends the chat; their next message starts over with the assistant. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/end",
};

export async function handler(ctx: RequestContext) {
  const { after } = parseSchema(supportPollSchema, ctx.body);
  return supportService.end(visitorFrom(ctx), after);
}
