import { parseSchema } from "@/lib/parse-schema";
import { cardSessionSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";

/** Card payment session for a placed order (order number + email, like Order Lookup). */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/payments/card-session",
};

export async function handler(ctx: RequestContext) {
  const body = parseSchema(cardSessionSchema, ctx.body);
  return cardPaymentService.session(body.orderNumber, body.email);
}
