import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import type { CommerceSettings } from "@/constants/commerce";
import type { StorefrontContent, StorefrontTheme } from "@/constants/storefront";
import { apiRequest, publicApiRead } from "@/lib/api/client";
import { type StorefrontPayload, storefrontStateSchema } from "@/lib/api/schemas";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";

export type StorefrontState = {
  commerce: CommerceSettings;
  theme: StorefrontTheme;
  content: StorefrontContent;
};

/** Published storefront, shared by every visitor; expired by `revalidateStorefront()` on publish. */
const readPublishedStorefront = unstable_cache(
  async (): Promise<StorefrontPayload> => publicApiRead("/storefront", storefrontStateSchema),
  ["storefront-published"],
  { tags: [CACHE_TAGS.storefront], revalidate: CACHE_LIFETIME_SECONDS.storefront },
);

/** Admin draft document (team contract #5). `version` drives optimistic locking on save/publish. */
export const storefrontDraftSchema = storefrontStateSchema.extend({
  version: z.number().int(),
  updatedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  hasUnpublishedChanges: z.boolean(),
});

export type StorefrontDraftPayload = z.infer<typeof storefrontDraftSchema>;

export type StorefrontDraftWrite = {
  commerce: CommerceSettings;
  theme: StorefrontTheme;
  content: StorefrontContent;
  version: number;
};

export const storefrontService = {
  getFull: async (): Promise<StorefrontPayload> => readPublishedStorefront(),
  /** Session-scoped (MANAGE_CMS) — never cached. */
  getDraft: async (): Promise<StorefrontDraftPayload> =>
    apiRequest("GET", "/admin/storefront/draft", { schema: storefrontDraftSchema }),
  saveDraft: async (draft: StorefrontDraftWrite): Promise<StorefrontDraftPayload> =>
    apiRequest("PUT", "/admin/storefront/draft", { schema: storefrontDraftSchema, body: draft }),
  publishDraft: async (version: number): Promise<StorefrontDraftPayload> =>
    apiRequest("POST", "/admin/storefront/publish", { schema: storefrontDraftSchema, body: { version } }),
  discardDraft: async (): Promise<StorefrontDraftPayload> =>
    apiRequest("POST", "/admin/storefront/discard", { schema: storefrontDraftSchema, body: {} }),
};
