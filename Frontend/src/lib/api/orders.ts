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

export type AdminOrderFilters = {
  status?: string | undefined;
  search?: string | undefined;
  paymentStatus?: string | undefined;
  /** Inclusive days (YYYY-MM-DD) in `timeZone`. */
  from?: string | undefined;
  to?: string | undefined;
  timeZone?: string | undefined;
};

const text = z.string();
const orderExportRowSchema = z.object({
  orderNumber: text,
  createdAt: text,
  status: text,
  paymentMethod: text,
  paymentStatus: text,
  customer: text,
  email: text,
  phone: text,
  address: text,
  city: text,
  postalCode: text,
  items: text,
  subtotal: text,
  discount: text,
  shipping: text,
  tax: text,
  total: text,
  amountPaid: text,
  amountRefunded: text,
  currency: text,
  trackingNumber: text,
});
export type OrderExportRow = z.infer<typeof orderExportRowSchema>;

const orderExportSchema = z.object({ orders: z.array(orderExportRowSchema), truncated: z.boolean(), limit: z.number() });
const EXPORT_TIMEOUT_MS = 10_000;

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
  listAdmin: async (page = 1, limit = 20, filters: AdminOrderFilters = {}) =>
    apiRequest("GET", `/admin/orders${toQuery({ page, limit, ...filters })}`, { schema: orderListSchema }),
  exportAdmin: async (filters: AdminOrderFilters) =>
    apiRequest("GET", `/admin/orders/export${toQuery(filters)}`, { schema: orderExportSchema, timeoutMs: EXPORT_TIMEOUT_MS }),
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
