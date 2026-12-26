import { z } from "zod";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import { uuidSchema } from "@/schemas/common";
import { CHECKOUT_LIMITS } from "@/schemas/order";

const usageLimit = z.number().int("Use a whole number.").min(1, "Enter at least 1.").max(1_000_000).nullable();
const day = z.iso.date("Enter a valid date.").nullable();

/** Create and edit use the same complete input; null means "no limit". */
export const promoInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, "Use 2–40 letters, numbers or hyphens."),
    discountType: z.enum([DISCOUNT_TYPES.PERCENTAGE, DISCOUNT_TYPES.FIXED]),
    amount: z.number().min(0.01, "Enter more than 0.").max(9_999_999_999).multipleOf(0.01, "Use at most 2 decimals."),
    minSubtotal: z.number().min(0, "Can't be negative.").max(9_999_999_999).multipleOf(0.01, "Use at most 2 decimals."),
    startsOn: day.default(null),
    endsOn: day.default(null),
    maxUses: usageLimit.default(null),
    maxUsesPerCustomer: usageLimit.default(null),
  })
  .refine((value) => value.discountType !== DISCOUNT_TYPES.PERCENTAGE || value.amount <= 100, {
    path: ["amount"],
    message: "A percentage can't be more than 100.",
  })
  .refine((value) => !value.startsOn || !value.endsOn || value.endsOn >= value.startsOn, {
    path: ["endsOn"],
    message: "The end date is before the start date.",
  });

export type PromoInput = z.output<typeof promoInputSchema>;

/** `version`: the promo version the admin form was opened with. */
export const promoUpdateSchema = promoInputSchema.and(z.object({ version: z.number().int().min(1) }));

export type PromoUpdate = z.output<typeof promoUpdateSchema>;

/** Read-only price check of a code for the current bag. */
export const promoQuoteSchema = z.object({
  promoCode: z.string().trim().min(1, "Enter a promo code.").max(40, "This code is not valid."),
  email: z.email().max(254).optional(),
  items: z
    .array(z.object({ productId: uuidSchema, quantity: z.number().int().min(1).max(CHECKOUT_LIMITS.maxQuantity) }))
    .min(1)
    .max(CHECKOUT_LIMITS.maxItems),
});

export type PromoQuoteInput = z.output<typeof promoQuoteSchema>;
