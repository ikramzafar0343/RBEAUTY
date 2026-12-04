import { parseSchema } from "@/lib/parse-schema";
import { checkoutSchema, idempotencyKeySchema } from "@/schemas/order";
import type { RouteDefinition } from "@/server/http/load-routes";
import { header, type RequestContext } from "@/server/http/respond";
import { HttpResult } from "@/server/http/result";
import { authService } from "@/server/services/auth/auth.service";
import { checkout } from "@/server/services/orders/checkout.service";

/**
 * COD checkout. Requires `Idempotency-Key: <uuid>` (contract #2):
 * 201 new order · 200 + `Idempotent-Replayed: true` for a repeat of the same request ·
 * 409 IDEMPOTENCY_KEY_REUSED (same key, different body) · 409 IDEMPOTENCY_IN_PROGRESS ·
 * 409 OUT_OF_STOCK. Notifications are queued in the outbox, never awaited here.
 */
export const definition: RouteDefinition = {
  method: "POST",
  path: "/orders",
};

export async function handler(ctx: RequestContext) {
  const idempotencyKey = parseSchema(idempotencyKeySchema, header(ctx.headers, "idempotency-key") ?? "");
  const body = parseSchema(checkoutSchema, ctx.body);
  const user = await authService.getUserFromSession(ctx.sessionToken);
  const result = await checkout(body, user?.id ?? null, idempotencyKey.toLowerCase());
  return result.replayed
    ? new HttpResult(200, result.order, { "Idempotent-Replayed": "true" })
    : new HttpResult(201, result.order);
}
