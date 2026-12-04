import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { okSchema } from "@/lib/api/schemas";

/** Postgres NUMERIC columns arrive as strings; accept numbers too so a typed backend stays compatible. */
const numericText = z.union([z.string(), z.number()]).transform(String);

const promoRowSchema = z.object({
  id: z.string(),
  code: z.string(),
  discount_type: z.string(),
  amount: numericText,
  min_subtotal: numericText,
  active: z.boolean(),
});

export type PromoRow = z.infer<typeof promoRowSchema>;

export const promoService = {
  list: async () => apiRequest("GET", "/admin/promos", { schema: z.array(promoRowSchema) }),
  create: async (input: { code: string; discountType: string; amount: number; minSubtotal: number }) =>
    apiRequest("POST", "/admin/promos", { schema: promoRowSchema, body: input }),
  setActive: async (id: string, active: boolean) =>
    apiRequest("PATCH", `/admin/promos/${pathSegment(id, z.uuid())}`, { schema: okSchema, body: { active } }),
};
