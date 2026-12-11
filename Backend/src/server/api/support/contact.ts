import { parseSchema } from "@/lib/parse-schema";
import { supportContactSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Name, email and phone so staff can follow up. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/contact",
};

export async function handler(ctx: RequestContext) {
  return supportService.contact(visitorFrom(ctx), parseSchema(supportContactSchema, ctx.body));
}
