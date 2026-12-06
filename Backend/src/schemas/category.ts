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

export const createCategorySchema = z.object({
  label: z.string().trim().min(1).max(80),
  slug: categorySlugSchema.optional(),
});

export const updateCategorySchema = z
  .object({
    label: z.string().trim().min(1).max(80).optional(),
    slug: categorySlugSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.label !== undefined || value.slug !== undefined || value.sortOrder !== undefined || value.isActive !== undefined, {
    message: "Provide at least one field to update",
  });

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
