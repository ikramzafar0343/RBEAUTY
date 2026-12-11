"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { GLOW_MODES } from "@/constants/card-glow";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { categoryService, type CategoryWriteInput } from "@/lib/api/categories";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateStorefront } from "@/lib/revalidate-storefront";

const idSchema = z.uuid();
const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .min(2)
  .max(60);

const merchFields = {
  description: z.string().trim().max(240).optional(),
  imageUrl: z.string().trim().max(2_000).optional(),
  cardColor: z
    .string()
    .trim()
    .regex(/^$|^#[0-9A-Fa-f]{6}$/)
    .optional(),
  showOnHomepage: z.boolean().optional(),
  glowMode: z.enum(GLOW_MODES).optional(),
  glowColor: z
    .string()
    .trim()
    .regex(/^$|^#[0-9A-Fa-f]{6}$/)
    .optional(),
};

const createSchema = z.object({
  label: z.string().trim().min(1).max(80),
  slug: slugSchema.optional(),
  ...merchFields,
});

const updateSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  slug: slugSchema.optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
  ...merchFields,
});

export async function createCategoryAction(
  input: CategoryWriteInput & { label: string },
): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.category.create", async () => {
    const body = parseSchema(createSchema, input);
    const payload: CategoryWriteInput & { label: string } = { label: body.label };
    if (body.slug) {
      payload.slug = body.slug;
    }
    if (body.description !== undefined) {
      payload.description = body.description;
    }
    if (body.imageUrl !== undefined) {
      payload.imageUrl = body.imageUrl;
    }
    if (body.cardColor !== undefined) {
      payload.cardColor = body.cardColor;
    }
    if (body.showOnHomepage !== undefined) {
      payload.showOnHomepage = body.showOnHomepage;
    }
    if (body.glowMode !== undefined) {
      payload.glowMode = body.glowMode;
      payload.glowColor = body.glowColor ?? "";
    }
    const row = await categoryService.create(payload);
    revalidateStorefront();
    refresh();
    return { id: row.id };
  });
}

export async function updateCategoryAction(
  id: string,
  input: CategoryWriteInput,
): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.category.update", async () => {
    const categoryId = parseSchema(idSchema, id);
    const body = parseSchema(updateSchema, input);
    const payload: CategoryWriteInput = {};
    if (body.label !== undefined) {
      payload.label = body.label;
    }
    if (body.slug !== undefined) {
      payload.slug = body.slug;
    }
    if (body.sortOrder !== undefined) {
      payload.sortOrder = body.sortOrder;
    }
    if (body.isActive !== undefined) {
      payload.isActive = body.isActive;
    }
    if (body.description !== undefined) {
      payload.description = body.description;
    }
    if (body.imageUrl !== undefined) {
      payload.imageUrl = body.imageUrl;
    }
    if (body.cardColor !== undefined) {
      payload.cardColor = body.cardColor;
    }
    if (body.showOnHomepage !== undefined) {
      payload.showOnHomepage = body.showOnHomepage;
    }
    if (body.glowMode !== undefined) {
      payload.glowMode = body.glowMode;
      payload.glowColor = body.glowColor ?? "";
    }
    const row = await categoryService.update(categoryId, payload);
    revalidateStorefront();
    refresh();
    return { id: row.id };
  });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult<{ deleted: boolean }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.category.delete", async () => {
    await categoryService.remove(parseSchema(idSchema, id));
    revalidateStorefront();
    refresh();
    return { deleted: true };
  });
}
