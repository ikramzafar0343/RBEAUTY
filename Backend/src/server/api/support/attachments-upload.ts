import { parseSchema } from "@/lib/parse-schema";
import { supportUploadSchema } from "@/schemas/support";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { visitorFrom } from "@/server/http/support-visitor";
import { supportService } from "@/server/services/support/support.service";

/** Customer file (JPG/PNG/WebP image or PDF, up to 10 MB). */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/support/attachments",
};

export async function handler(ctx: RequestContext) {
  return supportService.upload(visitorFrom(ctx), parseSchema(supportUploadSchema, ctx.body));
}
