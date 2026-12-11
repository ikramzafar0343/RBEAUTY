import { parseSchema } from "@/lib/parse-schema";
import { supportRatingSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Chat rating after it is solved. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/rating",
};

export async function handler(ctx: RequestContext) {
  return supportService.rate(visitorFrom(ctx), parseSchema(supportRatingSchema, ctx.body));
}
