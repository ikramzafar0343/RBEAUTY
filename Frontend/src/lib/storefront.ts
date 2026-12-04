import "server-only";

import { draftMode } from "next/headers";
import { cache } from "react";

import { type CommerceSettings, resolveCommerceSettings } from "@/constants/commerce";
import { hasPermission } from "@/constants/roles";
import {
  resolveStorefrontContent,
  resolveStorefrontTheme,
  type StorefrontContent,
  type StorefrontTheme,
} from "@/constants/storefront";
import { storefrontService } from "@/lib/api/storefront";
import { AppError } from "@/lib/app-error";
import { getSessionUser } from "@/lib/session";

export type ResolvedStorefront = {
  commerce: CommerceSettings;
  theme: StorefrontTheme;
  content: StorefrontContent;
};

/** Commerce is already schema-validated by the API layer; theme and content are resolved field-by-field. */
type RawStorefront = { commerce: CommerceSettings; theme: unknown; content: unknown };

function resolve(raw: RawStorefront | null): ResolvedStorefront {
  return {
    commerce: resolveCommerceSettings(raw?.commerce),
    theme: resolveStorefrontTheme(raw?.theme),
    content: resolveStorefrontContent(raw?.content),
  };
}

/**
 * Published CMS state. Only a genuine "not configured yet" answer (404) maps to the built-in
 * defaults; every other failure propagates to the route's error boundary instead of silently
 * rendering default prices, shipping and copy.
 */
async function readPublished(): Promise<RawStorefront | null> {
  try {
    return await storefrontService.getFull();
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * True when the current request renders the unpublished draft (admin live preview). Draft Mode
 * is switched on only by the admin preview route; the session is re-checked here so a leftover
 * bypass cookie never exposes drafts to anyone without MANAGE_CMS.
 */
export const isStorefrontPreview = cache(async (): Promise<boolean> => {
  const draft = await draftMode();
  if (!draft.isEnabled) {
    return false;
  }
  const user = await getSessionUser();
  return Boolean(user && hasPermission(user.role, "MANAGE_CMS"));
});

/** Live storefront regardless of Draft Mode (admin screens: order messages, live comparison). */
export const getPublishedStorefront = cache(async (): Promise<ResolvedStorefront> => resolve(await readPublished()));

export const getStorefront = cache(async (): Promise<ResolvedStorefront> => {
  if (await isStorefrontPreview()) {
    return resolve(await storefrontService.getDraft());
  }
  return getPublishedStorefront();
});
