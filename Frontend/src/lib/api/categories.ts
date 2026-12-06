import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { apiRequest, publicApiRead } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";

const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  label: z.string(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  productCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CategoryRow = z.infer<typeof categorySchema>;

const categoryListSchema = z.array(categorySchema);
const deletedSchema = z.object({ id: z.string(), deleted: z.boolean() });

const catalogCache = { tags: [CACHE_TAGS.catalog], revalidate: CACHE_LIFETIME_SECONDS.catalog };

const readPublicCategories = unstable_cache(
  async (): Promise<CategoryRow[]> => publicApiRead("/categories", categoryListSchema),
  ["catalog-categories"],
  catalogCache,
);

export const categoryService = {
  listActive: async (): Promise<CategoryRow[]> => readPublicCategories(),
  listAdmin: async (): Promise<CategoryRow[]> =>
    apiRequest("GET", "/admin/categories", { schema: categoryListSchema }),
  create: async (input: { label: string; slug?: string }) =>
    apiRequest("POST", "/admin/categories", { schema: categorySchema, body: input }),
  update: async (
    id: string,
    input: { label?: string; slug?: string; sortOrder?: number; isActive?: boolean },
  ) =>
    apiRequest("PATCH", `/admin/categories/${pathSegment(id, z.uuid())}`, {
      schema: categorySchema,
      body: input,
    }),
  remove: async (id: string) =>
    apiRequest("DELETE", `/admin/categories/${pathSegment(id, z.uuid())}`, { schema: deletedSchema }),
};
