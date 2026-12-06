import { z } from "zod";

import { uuidSchema } from "@/schemas/common";

export const categorySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens")
  .min(2)
  .max(60);

export const categoryIdParamSchema = z.object({
  id: uuidSchema,
});

const merchFields = {
  description: z.string().trim().max(240).optional(),
  imageUrl: z.string().trim().max(2_000).optional(),
  cardColor: z
    .string()
    .trim()
    .regex(/^$|^#[0-9A-Fa-f]{6}$/, "Use a hex colour like #E8E8E8")
    .optional(),
  showOnHomepage: z.boolean().optional(),
};

export const createCategorySchema = z.object({
  label: z.string().trim().min(1).max(80),
  slug: categorySlugSchema.optional(),
  ...merchFields,
});

export const updateCategorySchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    slug: categorySlugSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
    ...merchFields,
  })
  .refine(
    (value) =>
      value.label !== undefined ||
      value.slug !== undefined ||
      value.sortOrder !== undefined ||
      value.isActive !== undefined ||
      value.description !== undefined ||
      value.imageUrl !== undefined ||
      value.cardColor !== undefined ||
      value.showOnHomepage !== undefined,
    { message: "Provide at least one field to update" },
  );

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
