import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { GLOW_MODES, type GlowMode } from "@/constants/card-glow";
import { apiRequest, publicApiRead } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";

const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  label: z.string(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  description: z.string().default(""),
  imageUrl: z.string().default(""),
  cardColor: z.string().default(""),
  showOnHomepage: z.boolean().default(true),
  glowMode: z.enum(GLOW_MODES).default("default"),
  glowColor: z.string().nullable().default(null),
  productCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CategoryRow = z.infer<typeof categorySchema>;

export type CategoryWriteInput = {
  label?: string;
  slug?: string;
  sortOrder?: number;
  isActive?: boolean;
  description?: string;
  imageUrl?: string;
  cardColor?: string;
  showOnHomepage?: boolean;
  glowMode?: GlowMode;
  glowColor?: string;
};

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
  listHomepage: async (): Promise<CategoryRow[]> =>
    (await readPublicCategories()).filter((row) => row.showOnHomepage && row.isActive),
  listAdmin: async (): Promise<CategoryRow[]> =>
    apiRequest("GET", "/admin/categories", { schema: categoryListSchema }),
  create: async (input: CategoryWriteInput & { label: string }) =>
    apiRequest("POST", "/admin/categories", { schema: categorySchema, body: input }),
  update: async (id: string, input: CategoryWriteInput) =>
    apiRequest("PATCH", `/admin/categories/${pathSegment(id, z.uuid())}`, {
      schema: categorySchema,
      body: input,
    }),
  remove: async (id: string) =>
    apiRequest("DELETE", `/admin/categories/${pathSegment(id, z.uuid())}`, { schema: deletedSchema }),
};
