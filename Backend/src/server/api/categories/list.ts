import type { RouteDefinition } from "@/server/http/load-routes";
import { categoryService } from "@/server/services/categories/category.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/categories",
};

export async function handler() {
  return categoryService.listActive();
}
