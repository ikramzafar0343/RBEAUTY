import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { requireAnyPermission } from "@/server/middleware/authorize";
import { authService } from "@/server/services/auth/auth.service";
import { categoryService } from "@/server/services/categories/category.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/admin/categories",
};

export async function handler(ctx: RequestContext) {
  await requireAnyPermission(await authService.getUserFromSession(ctx.sessionToken), [
    "MANAGE_PRODUCTS",
    "MANAGE_INVENTORY",
    "MANAGE_CMS",
  ]);
  return categoryService.listAdmin();
}
