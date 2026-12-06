"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { categoryService } from "@/lib/api/categories";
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

const createSchema = z.object({
  label: z.string().trim().min(1).max(80),
  slug: slugSchema.optional(),
});

const updateSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  slug: slugSchema.optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});

export async function createCategoryAction(input: {
  label: string;
  slug?: string;
}): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.category.create", async () => {
    const body = parseSchema(createSchema, input);
    const payload = body.slug ? { label: body.label, slug: body.slug } : { label: body.label };
    const row = await categoryService.create(payload);
    revalidateStorefront();
    refresh();
    return { id: row.id };
  });
}

export async function updateCategoryAction(
  id: string,
  input: { label?: string; slug?: string; sortOrder?: number; isActive?: boolean },
): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.category.update", async () => {
    const categoryId = parseSchema(idSchema, id);
    const body = parseSchema(updateSchema, input);
    const payload: { label?: string; slug?: string; sortOrder?: number; isActive?: boolean } = {};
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
