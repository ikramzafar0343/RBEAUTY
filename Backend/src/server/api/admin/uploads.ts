import { z } from "zod";

import { parseSchema } from "@/lib/parse-schema";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requireAnyPermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { uploadService } from "@/server/services/upload/upload.service";

export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/uploads",
};

const bodySchema = z.object({
  mimeType: z.string().min(1).max(100),
  data: z.string().min(1),
  /** Skip the studio cutout (full-bleed CMS photos); the image is still verified and re-encoded. */
  raw: z.boolean().optional(),
});

export async function handler(ctx: RequestContext) {
  requireAnyPermission(await authService.getUserFromSession(ctx.sessionToken), ["MANAGE_PRODUCTS", "MANAGE_CMS"]);
  const body = parseSchema(bodySchema, ctx.body);
  return uploadService.saveAdminMedia({ mimeType: body.mimeType, data: body.data, ...(body.raw === true ? { raw: true } : {}) });
}
