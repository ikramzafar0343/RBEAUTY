import "server-only";

import { resolveCommerceSettings } from "@/constants/commerce";
import { resolveStorefrontContent, resolveStorefrontTheme } from "@/constants/storefront";
import type { StorefrontDraftPayload } from "@/lib/api/storefront";

import type { DraftMeta, DraftSnapshot } from "./model/editorState";

export function toDraftMeta(payload: StorefrontDraftPayload): DraftMeta {
  return {
    version: payload.version,
    updatedAt: payload.updatedAt,
    publishedAt: payload.publishedAt,
    hasUnpublishedChanges: payload.hasUnpublishedChanges,
  };
}

/** Resolve an API draft into the editor's document shape (same resolvers the storefront renders with). */
export function toDraftSnapshot(payload: StorefrontDraftPayload): DraftSnapshot {
  return {
    ...toDraftMeta(payload),
    document: {
      commerce: resolveCommerceSettings(payload.commerce),
      theme: resolveStorefrontTheme(payload.theme),
      content: resolveStorefrontContent(payload.content),
    },
  };
}
