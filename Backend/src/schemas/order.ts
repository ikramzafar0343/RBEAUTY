import { z } from "zod";

import { isCustomSize } from "@/constants/catalog";
import { ORDER_STATUS, PAYMENT_METHODS } from "@/constants/order-status";
import { deliveryAddressFields } from "@/schemas/address";
import { paginationSchema, uuidSchema } from "@/schemas/common";

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/);

export const customizationSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a name or initials.").max(80),
    logoUrl: z
      .string()
      .trim()
      .regex(/^\/uploads\/[A-Za-z0-9._-]+$/)
      .nullable()
      .optional(),
    color: hexColor.nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .transform((value) => ({
    name: value.name,
    logoUrl: value.logoUrl || null,
    color: value.color || null,
    notes: value.notes || null,
  }));

export type LineCustomization = z.infer<typeof customizationSchema>;

/** Contract #9 limits: shared by checkout and the saved bag. */
export const CHECKOUT_LIMITS = { maxItems: 50, maxQuantity: 20, maxOptionLength: 40 } as const;

const lineOptionFields = {
  size: z.string().trim().max(CHECKOUT_LIMITS.maxOptionLength).nullable().optional(),
  color: z.string().trim().max(CHECKOUT_LIMITS.maxOptionLength).nullable().optional(),
  colorHex: hexColor.nullable().optional(),
  customization: customizationSchema.nullable().optional(),
};

function refineCustomSize(
  item: { size?: string | null | undefined; customization?: LineCustomization | null | undefined },
  ctx: z.RefinementCtx,
): void {
  if (isCustomSize(item.size) && !item.customization?.name?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a name or initials for a custom size.",
      path: ["customization", "name"],
    });
  }
}

function stripNonCustomSize<T extends { size?: string | null | undefined; customization?: LineCustomization | null | undefined }>(
  item: T,
): T {
  if (isCustomSize(item.size)) {
    return item;
  }
  return { ...item, customization: null };
}

export function parseLineCustomization(value: unknown): LineCustomization | null {
  let next = value;
  if (typeof next === "string") {
    try {
      next = JSON.parse(next) as unknown;
    } catch {
      return null;
    }
  }
  const parsed = customizationSchema.safeParse(next);
  return parsed.success ? parsed.data : null;
}

export const checkoutSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .max(254)
    .pipe(z.email("Enter a valid email address.")),
  ...deliveryAddressFields,
  paymentMethod: z.enum([PAYMENT_METHODS.COD, PAYMENT_METHODS.ONLINE]),
  items: z
    .array(
      z
        .object({
          productId: uuidSchema,
          quantity: z.coerce.number().int().min(1).max(CHECKOUT_LIMITS.maxQuantity),
          ...lineOptionFields,
        })
        .superRefine(refineCustomSize)
        .transform(stripNonCustomSize),
    )
    .min(1)
    .max(CHECKOUT_LIMITS.maxItems),
  notes: z.string().trim().max(500).nullable().optional(),
  promoCode: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9_-]*$/, "Promo codes use letters and numbers only.")
    .optional(),
  /** Total the shopper saw. A different price is refused instead of charged. */
  expectedTotal: z.number().min(0).multipleOf(0.01).optional(),
});

export const myOrdersQuerySchema = paginationSchema.extend({
  status: z.enum([...(Object.values(ORDER_STATUS) as [string, ...string[]]), "all"]).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(Object.values(ORDER_STATUS) as [string, ...string[]]),
  /** Cancelling a paid card order: refund what is left of the payment, or keep it. */
  refund: z.boolean().optional(),
});

export const cartItemSchema = z
  .object({
    productId: uuidSchema,
    quantity: z.coerce.number().int().min(1).max(CHECKOUT_LIMITS.maxQuantity),
    ...lineOptionFields,
  })
  .transform(stripNonCustomSize);

export const cartStateSchema = z.object({
  items: z.array(cartItemSchema).max(CHECKOUT_LIMITS.maxItems),
});

/** Contract #2: one client-minted UUID per checkout intent, sent as `Idempotency-Key`. */
export const idempotencyKeySchema = z.uuid("Idempotency-Key must be a UUID");

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const wishlistStateSchema = z.object({
  ids: z.array(uuidSchema).max(100),
});
