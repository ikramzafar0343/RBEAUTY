"use server";

import { z } from "zod";

import { normalizeCurrency, resolveCommerceSettings } from "@/constants/commerce";
import { supportPhoneProblem } from "@/constants/site";
import { resolveStorefrontContent, resolveStorefrontTheme } from "@/constants/storefront";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { storefrontService } from "@/lib/api/storefront";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateStorefront } from "@/lib/revalidate-storefront";

import type { DraftMeta, DraftSnapshot, StorefrontDocument } from "./model/editorState";
import { finalizeStorefrontContent } from "./model/finalize";
import { toDraftMeta, toDraftSnapshot } from "./snapshot";

/** Money is stored to the cent; finer input is rounded rather than rejected upstream. */
const money = z
  .number()
  .min(0)
  .max(9_999_999_999)
  .transform((value) => Math.round(value * 100) / 100);

/** Commerce settings are typed money/tax values; theme and content are normalised by the shared resolvers. */
const documentSchema = z.object({
  commerce: z.object({
    currency: z.string().max(8),
    standardShippingFee: money,
    freeShippingThreshold: money,
    freeShippingEnabled: z.boolean(),
    taxEnabled: z.boolean(),
    taxRate: z
      .number()
      .min(0)
      .max(100)
      .transform((value) => Math.round(value * 100) / 100),
    taxLabel: z.string().trim().max(40),
  }),
  theme: z.record(z.string(), z.unknown()),
  content: z.record(z.string(), z.unknown()).superRefine((content, ctx) => {
    const problem = typeof content.supportPhone === "string" ? supportPhoneProblem(content.supportPhone) : null;
    if (problem) {
      ctx.addIssue({ code: "custom", path: ["supportPhone"], message: problem });
    }
  }),
});

const versionSchema = z.number().int().min(0);

/** Autosave / Save: writes the draft only (409 VERSION_CONFLICT when another session saved first). */
export async function saveStorefrontDraftAction(
  document: StorefrontDocument,
  version: number,
): Promise<ActionResult<DraftMeta>> {
  return runAdminAction(["MANAGE_CMS"], "admin.storefront.saveDraft", async () => {
    const parsed = parseSchema(documentSchema, document);
    const saved = await storefrontService.saveDraft({
      commerce: resolveCommerceSettings({ ...parsed.commerce, currency: normalizeCurrency(parsed.commerce.currency) }),
      theme: resolveStorefrontTheme(parsed.theme),
      content: finalizeStorefrontContent(resolveStorefrontContent(parsed.content)),
      version: parseSchema(versionSchema, version),
    });
    return toDraftMeta(saved);
  });
}

/** Publish the saved draft to the live store, then expire cached storefront reads. */
export async function publishStorefrontAction(version: number): Promise<ActionResult<DraftMeta>> {
  return runAdminAction(["MANAGE_CMS"], "admin.storefront.publish", async () => {
    const published = await storefrontService.publishDraft(parseSchema(versionSchema, version));
    revalidateStorefront();
    return toDraftMeta(published);
  });
}

/** Throw away unpublished edits: the draft is reset to the live storefront. */
export async function discardStorefrontDraftAction(): Promise<ActionResult<DraftSnapshot>> {
  return runAdminAction(["MANAGE_CMS"], "admin.storefront.discard", async () =>
    toDraftSnapshot(await storefrontService.discardDraft()),
  );
}
