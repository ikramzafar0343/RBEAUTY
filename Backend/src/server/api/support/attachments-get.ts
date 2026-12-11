import { parseSchema } from "@/lib/parse-schema";
import { supportIdParamSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** File bytes (base64) for the visitor who owns the chat. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/support/attachments/:id",
};

export async function handler(ctx: RequestContext) {
  const { id } = parseSchema(supportIdParamSchema, ctx.params);
  return supportService.attachment(visitorFrom(ctx), id);
}
