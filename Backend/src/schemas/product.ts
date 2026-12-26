import { z } from "zod";

import { GLOW_MODES } from "@/constants/card-glow";
import { DISCOUNT_TYPES, PRODUCT_STATUS } from "@/constants/catalog";
import { categorySlugSchema } from "@/schemas/category";
import { paginationSchema, searchText, uuidSchema } from "@/schemas/common";

export const productListQuerySchema = paginationSchema.extend({
  category: z.string().trim().min(1).max(60).optional(),
  bestSeller: z
    .union([z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === "true")),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  stockStatus: z.enum(["in-stock", "out-of-stock", "low-stock"]).optional(),
  status: z.enum([...(Object.values(PRODUCT_STATUS) as [string, ...string[]]), "all"]).optional(),
});

export const productSearchQuerySchema = productListQuerySchema.extend({
  q: z.string().transform((value) => searchText(value, 100)).pipe(z.string().min(1)),
});

export const productIdParamSchema = z.object({
  id: uuidSchema,
});

const productMoney = z.coerce.number().min(0).max(9_999_999_999).multipleOf(0.01);

const variantOption = z.string().trim().min(1).max(40).nullable();
const variantUnits = z.number().int().min(0).max(1_000_000);

const variantStockSchema = z.object({
  size: variantOption,
  color: variantOption,
  stock: variantUnits,
  /** The saved combination this number was edited from, as the admin saw it (also after a rename). */
  from: z.object({ size: variantOption, color: variantOption, stock: z.number().int().min(0) }).nullable().optional(),
});

export type VariantStockInput = z.infer<typeof variantStockSchema>;

const productFields = z.object({
  title: z.string().trim().min(2).max(200),
  sku: z.string().trim().toUpperCase().min(2).max(40).optional(),
  category: categorySlugSchema,
  categories: z.preprocess(
    (value) => (Array.isArray(value) && value.length === 0 ? undefined : value),
    z.array(categorySlugSchema).min(1).max(30).optional(),
  ),
  price: productMoney,
  originalPrice: productMoney.nullable().optional(),
  discount: productMoney.optional(),
  discountType: z.enum(Object.values(DISCOUNT_TYPES) as [string, ...string[]]).optional(),
  description: z
    .object({
      intro: z.string().trim().max(5_000).optional(),
      detail: z.string().trim().max(20_000).optional(),
      highlights: z.array(z.string().trim().max(300)).max(20).optional(),
    })
    .optional(),
  sizes: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  stock: z.preprocess(
    (value) => {
      if (value === "" || value === null || value === undefined) {
        return undefined;
      }
      const next = typeof value === "number" ? value : Number(value);
      return Number.isFinite(next) ? Math.trunc(next) : value;
    },
    z.number().int().min(0).max(1_000_000).optional(),
  ),
  /** Stock per size/colour (replaces `stock`); null goes back to a single number. */
  variantStock: z.array(variantStockSchema).min(1).max(900).nullable().optional(),
  /** Units the new numbers drop or replace without a `from`; must match what is in stock now. */
  replacesStock: z.number().int().min(0).optional(),
  /** Returned units the admin has dealt with. */
  dismissUnassigned: z.number().int().min(0).optional(),
  bestSeller: z.boolean().optional(),
  status: z.enum(Object.values(PRODUCT_STATUS) as [string, ...string[]]).optional(),
  specifications: z
    .object({
      composition: z.string().trim().max(2_000).optional(),
      care: z.string().trim().max(2_000).optional(),
      includes: z.string().trim().max(2_000).optional(),
    })
    .optional(),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(2_000),
        alt: z.string().trim().max(300).optional(),
        order: z.coerce.number().int().min(0).max(1_000).optional(),
      }),
    )
    .max(30)
    .optional(),
  returnPolicy: z.string().trim().max(5_000).optional(),
  tileColor: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .nullable()
      .optional(),
  ),
  glowMode: z.enum(GLOW_MODES).optional(),
  glowColor: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .nullable()
      .optional(),
  ),
  colors: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(40),
        hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
        imageUrl: z.string().trim().min(1).max(2_000).nullable().optional(),
      }),
    )
    .max(30)
    .optional(),
});

function percentageWithinBounds(value: { discount?: number | undefined; discountType?: string | undefined }): boolean {
  return value.discountType !== DISCOUNT_TYPES.PERCENTAGE || value.discount === undefined || value.discount <= 100;
}

const percentageIssue = { path: ["discount"], message: "Percentage discount cannot exceed 100" };

export const createProductSchema = productFields.refine(percentageWithinBounds, percentageIssue);

/** Contract #4: `version` is the product version the admin form was loaded with. */
export const updateProductSchema = productFields
  .partial()
  .extend({
    version: z.number().int().min(1),
    /** Stock the admin saw when typing a new one; a sale in between makes the save conflict. */
    expectedStock: z.number().int().min(0).optional(),
  })
  .refine(percentageWithinBounds, percentageIssue);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
