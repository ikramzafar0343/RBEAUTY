import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import type { CommerceSettings } from "@/constants/commerce";
import { ORDER_STATUS, type OrderStatus } from "@/constants/order-status";
import { apiRequest, publicApiRead } from "@/lib/api/client";
import { orderNumberSchema, pathSegment, toQuery } from "@/lib/api/path";
import { refundSchema, STRIPE_WRITE_TIMEOUT_MS } from "@/lib/api/payments";
import { commerceSchema, emptySchema, orderListSchema, orderSchema } from "@/lib/api/schemas";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";
import { idempotencyKeySchema } from "@/lib/idempotency";

export type OrderListResult = z.infer<typeof orderListSchema>;

const currencyTotalsSchema = z.object({ currency: z.string(), orders: z.number(), revenue: z.number(), aov: z.number() });

const orderSummarySchema = currencyTotalsSchema.extend({
  otherCurrencies: z.array(currencyTotalsSchema),
  toFulfil: z.number(),
  paymentAlerts: z.array(
    z.object({
      orderNumber: z.string(),
      kind: z.enum(["disputed", "cancelled_paid", "wrong_amount"]),
      amount: z.number(),
      currency: z.string(),
    }),
  ),
  byStatus: z.array(z.object({ status: z.string(), count: z.number() })),
  topSkus: z.array(z.object({ sku: z.string(), name: z.string(), units: z.number(), revenue: z.number() })),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;

const cancelledOrderSchema = z.object({ refund: refundSchema.nullable() });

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
  address2: text,
  city: text,
  state: text,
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
  /** `days` limits the sales figures; without it they cover all time. */
  summarize: async (days?: number) => apiRequest("GET", `/admin/orders/summary${toQuery({ days })}`, { schema: orderSummarySchema }),
  updateStatus: async (id: string, status: OrderStatus) =>
    apiRequest("PATCH", `/admin/orders/${pathSegment(id, orderIdSchema)}`, { schema: orderSchema, body: { status } }),
  /** Cancels the order; `refund` is needed when it holds a card payment (null = nothing to decide). */
  cancel: async (id: string, refund: boolean | null) =>
    apiRequest("PATCH", `/admin/orders/${pathSegment(id, orderIdSchema)}`, {
      schema: cancelledOrderSchema,
      body: { status: ORDER_STATUS.CANCELLED, ...(refund === null ? {} : { refund }) },
      timeoutMs: STRIPE_WRITE_TIMEOUT_MS,
    }),
  remove: async (id: string) =>
    apiRequest("DELETE", `/admin/orders/${pathSegment(id, orderIdSchema)}`, { schema: emptySchema }),
};
