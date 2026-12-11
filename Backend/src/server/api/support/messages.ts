import { parseSchema } from "@/lib/parse-schema";
import { supportMessageSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Customer message; the assistant answers while it owns the chat. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/messages",
};

export async function handler(ctx: RequestContext) {
  return supportService.send(visitorFrom(ctx), parseSchema(supportMessageSchema, ctx.body));
}
