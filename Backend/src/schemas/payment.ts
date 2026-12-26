import { z } from "zod";

import { emailSchema, uuidSchema } from "@/schemas/common";

const version = z.number().int().min(1);
const secretText = z.string().trim().min(10).max(300);

export const cardSessionSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  email: emailSchema,
});

export const paymentKeysSchema = z
  .object({
    publishableKey: secretText.optional(),
    secretKey: secretText.optional(),
    webhookSecret: secretText.optional(),
    /** The admin accepts that open payments can't be settled, because Stripe rejects the old key. */
    confirmOpenPayments: z.boolean().optional(),
    version,
  })
  .refine((value) => value.publishableKey ?? value.secretKey ?? value.webhookSecret, { message: "Provide at least one key" });

export const paymentVersionSchema = z.object({ version });

export const paymentMethodsSchema = z.object({
  codEnabled: z.boolean(),
  cardEnabled: z.boolean(),
  version,
});

export const refundRequestSchema = z.object({
  amount: z.number().positive().max(1_000_000),
  reason: z.string().trim().max(300).default(""),
  requestKey: uuidSchema,
});

export const orderIdParamSchema = z.object({ id: uuidSchema });
