import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { okSchema } from "@/lib/api/schemas";
import type { PromoInput, PromoQuoteInput, PromoUpdate } from "@/schemas/promo";

/** Postgres NUMERIC columns arrive as strings; accept numbers too so a typed backend stays compatible. */
const numericText = z.union([z.string(), z.number()]).transform(String);

const promoSchema = z.object({
  id: z.string(),
  code: z.string(),
  discount_type: z.string(),
  amount: numericText,
  min_subtotal: numericText,
  active: z.boolean(),
  starts_on: z.string().nullable(),
  ends_on: z.string().nullable(),
  max_uses: z.number().int().nullable(),
  max_uses_per_customer: z.number().int().nullable(),
  version: z.number().int(),
});

const promoRowSchema = promoSchema.extend({
  /** Orders currently counting against the limit (cancelled ones give their use back). */
  used_count: z.number().int(),
});

export type PromoRow = z.infer<typeof promoRowSchema>;

const promoQuoteResultSchema = z.object({
  code: z.string(),
  subtotal: z.number(),
  discount: z.number(),
  shippingFee: z.number(),
  taxAmount: z.number(),
  taxLabel: z.string(),
  total: z.number(),
});

export type PromoQuote = z.infer<typeof promoQuoteResultSchema>;

const promoPath = (id: string) => `/admin/promos/${pathSegment(id, z.uuid())}`;

export const promoService = {
  list: async () => apiRequest("GET", "/admin/promos", { schema: z.array(promoRowSchema) }),
  create: async (input: PromoInput) => apiRequest("POST", "/admin/promos", { schema: promoSchema, body: input }),
  update: async (id: string, input: PromoUpdate) => apiRequest("PUT", promoPath(id), { schema: promoSchema, body: input }),
  setActive: async (id: string, active: boolean) =>
    apiRequest("PATCH", promoPath(id), { schema: okSchema, body: { active } }),
  remove: async (id: string) => apiRequest("DELETE", promoPath(id), { schema: okSchema }),
  /** Shopper-facing price check; read-only. */
  quote: async (input: PromoQuoteInput) =>
    apiRequest("POST", "/promos/quote", { schema: promoQuoteResultSchema, body: input }),
};
