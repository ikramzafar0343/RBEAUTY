import { parseSchema } from "@/lib/parse-schema";
import { cardSessionSchema } from "@/schemas/payment";
import type { RouteDefinition } from "@/server/http/load-routes";
import type { RequestContext } from "@/server/http/respond";
import { cardPaymentService } from "@/server/services/payments/card-payment.service";

/** Cancels an unpaid card order (order number + email, like the card session) and returns the order. */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/payments/card-cancel",
};

export async function handler(ctx: RequestContext) {
  const body = parseSchema(cardSessionSchema, ctx.body);
  return cardPaymentService.cancel(body.orderNumber, body.email);
}
