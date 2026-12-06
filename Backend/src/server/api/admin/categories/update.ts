import { parseSchema } from "@/lib/parse-schema";
import { categoryIdParamSchema, updateCategorySchema } from "@/schemas/category";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requirePermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { categoryService } from "@/server/services/categories/category.service";

export const definition: RouteDefinition = {
  method: "PATCH",
  path: "/admin/categories/:id",
};

export async function handler(ctx: RequestContext) {
  const actor = requirePermission(await authService.getUserFromSession(ctx.sessionToken), "MANAGE_PRODUCTS");
  const params = parseSchema(categoryIdParamSchema, ctx.params);
  const body = parseSchema(updateCategorySchema, ctx.body);
  return categoryService.update(actor, params.id, body);
}
