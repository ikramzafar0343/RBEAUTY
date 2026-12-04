"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { promoService } from "@/lib/api/promo";
import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";

/** Mirrors the API's createPromoSchema so mistakes surface as field errors before the round trip. */
const promoInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, "Use 2–40 letters, numbers or hyphens."),
    discountType: z.enum([DISCOUNT_TYPES.PERCENTAGE, DISCOUNT_TYPES.FIXED]),
    amount: z.number().int("Use a whole number.").min(1, "Enter at least 1.").max(9_999_999_999),
    minSubtotal: z.number().min(0, "Can't be negative.").max(9_999_999_999),
  })
  .refine((value) => value.discountType !== DISCOUNT_TYPES.PERCENTAGE || value.amount <= 100, {
    path: ["amount"],
    message: "A percentage can't be more than 100.",
  });

export type PromoInput = z.input<typeof promoInputSchema>;

export async function createPromoAction(input: PromoInput): Promise<ActionResult<{ code: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.promo.create", async () => {
    const parsed = parseSchema(promoInputSchema, input);
    try {
      const created = await promoService.create(parsed);
      refresh();
      return { code: created.code };
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 409) {
        throw AppError.validation([{ field: "code", message: `${parsed.code} already exists. Pick another code.` }]);
      }
      throw error;
    }
  });
}

export async function setPromoActiveAction(promoId: string, active: boolean): Promise<ActionResult> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.promo.toggle", async () => {
    await promoService.setActive(parseSchema(z.uuid(), promoId), parseSchema(z.boolean(), active));
    refresh();
    return null;
  });
}
