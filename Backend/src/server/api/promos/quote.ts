import { parseSchema } from "@/lib/parse-schema";
import { promoQuoteSchema } from "@/schemas/promo";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { promoCheckoutService } from "@/server/services/promo/promo-checkout.service";

/** Prices the bag with a promo code. Changes nothing; an unusable code answers 400 on `promoCode`. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/promos/quote",
};

export async function handler(ctx: RequestContext) {
  return promoCheckoutService.quote(parseSchema(promoQuoteSchema, ctx.body));
}
