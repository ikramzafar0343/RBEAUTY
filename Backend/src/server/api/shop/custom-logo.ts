import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { uploadService } from "@/server/services/upload/upload.service";

export const definition: RouteDefinition = {
  method: "POST",
  path: "/shop/custom-logo",
};

const bodySchema = z.object({
  mimeType: z.string().min(1).max(100),
  data: z.string().min(1),
});

export async function handler(ctx: RequestContext) {
  return uploadService.saveCustomLogo(parseSchema(bodySchema, ctx.body));
}
