import { parseSchema } from "@/lib/parse-schema";
import { productSearchQuerySchema } from "@/schemas/product";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { canSeeUnpublishedProducts } from "@/server/services/products/catalog-visibility";
import { productService } from "@/server/services/products/product.service";

export const definition: RouteDefinition = {
  method: "GET",
  path: "/products/search",
};

export async function handler(ctx: RequestContext) {
  const query = parseSchema(productSearchQuerySchema, ctx.query);
  const canSeeUnpublished = await canSeeUnpublishedProducts(ctx.sessionToken, query.status);
  return productService.list({ ...query, search: query.q }, canSeeUnpublished);
}
