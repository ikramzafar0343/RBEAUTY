import { parseSchema } from "@/lib/parse-schema";
import { supportPollSchema, supportSolvedSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** "Did this solve it?" answer. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/solved",
};

export async function handler(ctx: RequestContext) {
  const { solved } = parseSchema(supportSolvedSchema, ctx.body);
  const { after } = parseSchema(supportPollSchema, ctx.query);
  return supportService.solved(visitorFrom(ctx), solved, after);
}
