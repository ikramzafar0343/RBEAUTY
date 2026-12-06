import { parseSchema } from "@/lib/parse-schema";
import { createCategorySchema } from "@/schemas/category";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { categoryService } from "@/server/services/categories/category.service";

export const definition: RouteDefinition = {
  method: "POST",
  path: "/admin/categories",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_PRODUCTS");
  const body = parseSchema(createCategorySchema, ctx.body);
  return categoryService.create(actor, body);
}
