import { parseSchema } from "@/lib/parse-schema";
import { cardSessionSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";

/** Payment state of an order (order number + email); polled by the confirmation page. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/payments/status",
};

export async function handler(ctx: RequestContext) {
  const body = parseSchema(cardSessionSchema, ctx.body);
  return cardPaymentService.status(body.orderNumber, body.email);
}
