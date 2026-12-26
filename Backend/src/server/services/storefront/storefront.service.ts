import type { PoolClient } from "pg";

import { type CommerceSettings, DEFAULT_COMMERCE_SETTINGS, resolveCommerceSettings } from "@/constants/commerce";
import {
  DEFAULT_STOREFRONT_CONTENT,
  DEFAULT_STOREFRONT_THEME,
  resolveStorefrontTheme,
  type StorefrontContent,
  type StorefrontTheme,
} from "@/constants/storefront";
import { domainErrors } from "@/lib/domain-errors";
import { withTransaction } from "@/server/database/query";
import {
  storefrontRepository,
  type StorefrontSettingsColumns,
} from "@/server/database/repositories/storefront/storefront.repository";

export type StorefrontState = {
  commerce: CommerceSettings;
  theme: StorefrontTheme;
  content: StorefrontContent;
};

/**
 * Documented default for a database that has no storefront row yet (fresh install before the
 * first publish). Database errors are never answered with this — they propagate as 503/500.
 */
const UNCONFIGURED_STOREFRONT: StorefrontState = {
  commerce: DEFAULT_COMMERCE_SETTINGS,
  theme: DEFAULT_STOREFRONT_THEME,
  content: DEFAULT_STOREFRONT_CONTENT,
};

export function rowToState(row: StorefrontSettingsColumns): StorefrontState {
  return {
    commerce: resolveCommerceSettings({
      currency: row.currency,
      standardShippingFee: Number(row.standard_shipping_fee),
      freeShippingThreshold: Number(row.free_shipping_threshold),
      freeShippingEnabled: row.free_shipping_enabled,
      taxEnabled: row.tax_enabled,
      taxRate: Number(row.tax_rate),
      taxLabel: row.tax_label,
    }),
    theme: resolveStorefrontTheme(row.theme),
    // Stored as sent by the editor; the frontend normalises with resolveStorefrontContent.
    content: (row.content ?? DEFAULT_STOREFRONT_CONTENT) as StorefrontContent,
  };
}

/** Summary stored in the audit log instead of the (up to 1.5 MB) content document. */
export function storefrontAuditSummary(state: StorefrontState, version: number): Record<string, unknown> {
  return { version, commerce: state.commerce, contentBytes: JSON.stringify(state.content).length };
}

function supportPhoneOf(content: unknown): string | null {
  const phone = (content as { supportPhone?: unknown } | null | undefined)?.supportPhone;
  return typeof phone === "string" ? phone : null;
}

export class StorefrontService {
  async getFull(): Promise<StorefrontState> {
    const row = await storefrontRepository.findLive();
    return row ? rowToState(row) : UNCONFIGURED_STOREFRONT;
  }

  async getPublished(): Promise<CommerceSettings> {
    return (await this.getFull()).commerce;
  }

  /** Checkout pricing source: read on the order transaction; a missing row is an outage, not a default. */
  async getLiveForCheckout(client?: PoolClient): Promise<{ commerce: CommerceSettings; supportPhone: string | null }> {
    const row = await storefrontRepository.findLive(client);
    if (!row) {
      throw domainErrors.unavailable("Store settings are not configured");
    }
    const state = rowToState(row);
    return { commerce: state.commerce, supportPhone: supportPhoneOf(state.content) };
  }

  /** The shop phone the owner saved, for customer messages; null means the default number. */
  async getSupportPhone(client: PoolClient): Promise<string | null> {
    return supportPhoneOf((await storefrontRepository.findLive(client))?.content);
  }

  /**
   * Swaps the hero clip for its converted cutout (system job, not an admin action). Returns
   * false when an admin changed the hero meanwhile, in which case nothing is written.
   */
  async replaceHeroVideo(
    expectedHeroSrc: string,
    media: { heroVideoSrc: string; heroVideoMobileSrc: string; heroVideoPosterSrc: string },
  ): Promise<boolean> {
    return withTransaction((client) => storefrontRepository.patchHeroContent(expectedHeroSrc, media, client));
  }
}

export const storefrontService = new StorefrontService();
