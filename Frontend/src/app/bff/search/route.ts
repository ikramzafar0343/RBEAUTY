import { z } from "zod";

import { orderService } from "@/lib/api/orders";
import { productService } from "@/lib/api/products";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";
import type { SearchHit } from "@/lib/search-hit";
import { searchText } from "@/schemas/common";

const querySchema = z
  .string()
  .transform((value) => searchText(value, 80))
  .pipe(z.string().min(2));

/** Header product search. Bounded input (2–80 chars, 8 hits); the backend rate-limits per client IP. */
export async function GET(request: Request): Promise<Response> {
  const query = querySchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!query.success) {
    return jsonResponse({ error: "Search needs at least 2 characters." }, 400);
  }
  try {
    const [products, commerce] = await Promise.all([
      productService.searchStorefront(query.data, 8),
      orderService.getCommerceSettings(),
    ]);
    const hits: SearchHit[] = products.map((product) => ({
      id: product.id,
      title: product.title,
      sku: product.sku,
      price: product.effectivePrice,
      image: product.images[0]?.url ?? null,
      currency: commerce.currency,
    }));
    return jsonResponse({ hits });
  } catch (error) {
    return errorResponse(error, "search.products");
  }
}
