import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import type { CommerceSettings } from "@/constants/commerce";
import type { OrderStatus } from "@/constants/order-status";
import { apiRequest, publicApiRead } from "@/lib/api/client";
import { orderNumberSchema, pathSegment, toQuery } from "@/lib/api/path";
import { commerceSchema, emptySchema, orderListSchema, orderSchema } from "@/lib/api/schemas";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";
import { idempotencyKeySchema } from "@/lib/idempotency";

export type OrderListResult = z.infer<typeof orderListSchema>;

const orderSummarySchema = z.object({
  orders: z.number(),
  revenue: z.number(),
  aov: z.number(),
  byStatus: z.array(z.object({ status: z.string(), count: z.number() })),
  topSkus: z.array(z.object({ sku: z.string(), name: z.string(), units: z.number(), revenue: z.number() })),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;

const orderIdSchema = z.uuid();

/** Published commerce settings (currency, shipping, tax) — public, shares the storefront tag. */
const readCommerceSettings = unstable_cache(
  async (): Promise<CommerceSettings> => publicApiRead("/commerce", commerceSchema),
  ["storefront-commerce"],
  { tags: [CACHE_TAGS.storefront], revalidate: CACHE_LIFETIME_SECONDS.storefront },
);

export const orderService = {
  getCommerceSettings: async () => readCommerceSettings(),
  /** `idempotencyKey` is the per-intent UUID rendered into the checkout form (team contract #2). */
  checkout: async (payload: unknown, idempotencyKey: string) =>
    apiRequest("POST", "/orders", {
      schema: orderSchema,
      body: payload,
      headers: { "Idempotency-Key": idempotencyKeySchema.parse(idempotencyKey) },
    }),
  listAdmin: async (page = 1, limit = 20, status?: string, cursor?: string) =>
    apiRequest("GET", `/admin/orders${toQuery({ page, limit, status, cursor })}`, { schema: orderListSchema }),
  getByOrderNumber: async (orderNumber: string) =>
    apiRequest("GET", `/orders/${pathSegment(orderNumber, orderNumberSchema, "orderNumber")}`, {
      schema: orderSchema,
    }),
  lookupGuest: async (orderNumber: string, email: string) =>
    apiRequest("POST", "/orders/lookup", { schema: orderSchema, body: { orderNumber, email } }),
  updateTracking: async (id: string, trackingNumber: string, trackingUrl: string) =>
    apiRequest("PATCH", `/admin/orders/${pathSegment(id, orderIdSchema)}/tracking`, {
      schema: orderSchema,
      body: { trackingNumber, trackingUrl },
    }),
  summarize: async () => apiRequest("GET", "/admin/orders/summary", { schema: orderSummarySchema }),
  updateStatus: async (id: string, status: OrderStatus) =>
    apiRequest("PATCH", `/admin/orders/${pathSegment(id, orderIdSchema)}`, { schema: orderSchema, body: { status } }),
  remove: async (id: string) =>
    apiRequest("DELETE", `/admin/orders/${pathSegment(id, orderIdSchema)}`, { schema: emptySchema }),
};
