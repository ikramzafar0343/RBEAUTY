import { z } from "zod";

import { supportPhoneProblem } from "@/constants/site";

const CONTENT_MAX_JSON_BYTES = 1_500_000;

/** Request body cap for the storefront save/publish routes (content + theme + commerce + JSON overhead). */
export const STOREFRONT_BODY_BYTES = 2_000_000;

/** Keys every saved content document must carry (the editor always sends the full document). */
const REQUIRED_CONTENT_KEYS = ["heroHeadline", "shopCategories", "faqItems", "megaMenus", "customTack"] as const;

const moneyInput = z.coerce.number().min(0).max(9_999_999_999).multipleOf(0.01);

export const commerceInputSchema = z
  .object({
    currency: z.string().trim().max(8),
    standardShippingFee: moneyInput,
    freeShippingThreshold: moneyInput,
    freeShippingEnabled: z.boolean(),
    taxEnabled: z.boolean(),
    taxRate: z.coerce.number().min(0).max(100).multipleOf(0.01),
    taxLabel: z.string().trim().max(40),
  })
  .partial();

export const storefrontContentSchema = z
  .record(z.string(), z.unknown())
  .superRefine((content, ctx) => {
    if (JSON.stringify(content).length > CONTENT_MAX_JSON_BYTES) {
      ctx.addIssue({ code: "custom", message: "Storefront content payload is too large" });
      return;
    }
    for (const key of REQUIRED_CONTENT_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(content, key)) {
        ctx.addIssue({ code: "custom", path: [key], message: `Missing required content key: ${key}` });
      }
    }
    const phoneProblem = typeof content.supportPhone === "string" ? supportPhoneProblem(content.supportPhone) : null;
    if (phoneProblem) {
      ctx.addIssue({ code: "custom", path: ["supportPhone"], message: phoneProblem });
    }
  });

/** Legacy direct publish (PUT /admin/storefront). */
export const storefrontUpdateSchema = z.object({
  commerce: commerceInputSchema.optional(),
  theme: z.unknown().optional(),
  content: storefrontContentSchema,
});

export const storefrontDraftSaveSchema = storefrontUpdateSchema.extend({
  version: z.number().int().min(0),
});

export const storefrontPublishSchema = z.object({
  version: z.number().int().min(1),
});
