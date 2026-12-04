import type { PoolClient } from "pg";

import type { CommerceSettings } from "@/constants/commerce";
import type { StorefrontContent, StorefrontTheme } from "@/constants/storefront";
import { query } from "@/server/database/query";

export const STOREFRONT_KEY = "default";

export type StorefrontSettingsColumns = {
  currency: string;
  standard_shipping_fee: string;
  free_shipping_threshold: string;
  free_shipping_enabled: boolean;
  tax_enabled: boolean;
  tax_rate: string;
  tax_label: string;
  theme: unknown;
  content: unknown;
  version: number;
};

export type StorefrontRow = StorefrontSettingsColumns & {
  setting_key: string;
  published_at: Date;
  updated_at: Date;
};

export type StorefrontWrite = {
  readonly commerce: CommerceSettings;
  readonly theme: StorefrontTheme;
  readonly content: StorefrontContent;
};

export const SETTINGS_COLUMNS = `currency, standard_shipping_fee, free_shipping_threshold, free_shipping_enabled,
  tax_enabled, tax_rate, tax_label, theme, content, version`;

export function settingsParams(input: StorefrontWrite): unknown[] {
  return [
    input.commerce.currency,
    input.commerce.standardShippingFee,
    input.commerce.freeShippingThreshold,
    input.commerce.freeShippingEnabled,
    input.commerce.taxEnabled,
    input.commerce.taxRate,
    input.commerce.taxLabel,
    JSON.stringify(input.theme),
    JSON.stringify(input.content),
  ];
}

/** Live (published) storefront row — the only source for GET /storefront and checkout pricing. */
export class StorefrontRepository {
  async findLive(client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<StorefrontRow | null> {
    const result = await query<StorefrontRow>(
      `SELECT setting_key, ${SETTINGS_COLUMNS}, published_at, updated_at
       FROM storefront_setting
       WHERE setting_key = $1
       ${options.forUpdate ? "FOR UPDATE" : ""}`,
      [STOREFRONT_KEY],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Replaces the live settings and bumps the published version. */
  async publish(input: StorefrontWrite, client: PoolClient): Promise<StorefrontRow> {
    const result = await query<StorefrontRow>(
      `INSERT INTO storefront_setting (
         setting_key, published, currency, standard_shipping_fee, free_shipping_threshold,
         free_shipping_enabled, tax_enabled, tax_rate, tax_label, theme, content, published_at
       ) VALUES ($10, true, $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, NOW())
       ON CONFLICT (setting_key) DO UPDATE SET
         published = true,
         currency = EXCLUDED.currency,
         standard_shipping_fee = EXCLUDED.standard_shipping_fee,
         free_shipping_threshold = EXCLUDED.free_shipping_threshold,
         free_shipping_enabled = EXCLUDED.free_shipping_enabled,
         tax_enabled = EXCLUDED.tax_enabled,
         tax_rate = EXCLUDED.tax_rate,
         tax_label = EXCLUDED.tax_label,
         theme = EXCLUDED.theme,
         content = EXCLUDED.content,
         published_at = NOW(),
         version = storefront_setting.version + 1
       RETURNING setting_key, ${SETTINGS_COLUMNS}, published_at, updated_at`,
      [...settingsParams(input), STOREFRONT_KEY],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Storefront publish returned no row");
    }
    return row;
  }

  /**
   * Merges `patch` into the live and draft content only while their `heroVideoSrc` still equals
   * `expectedHeroSrc` (system media conversion must not overwrite a newer admin choice).
   */
  async patchHeroContent(expectedHeroSrc: string, patch: Record<string, string>, client: PoolClient): Promise<boolean> {
    const live = await query(
      `UPDATE storefront_setting SET content = content || $3::jsonb, version = version + 1
       WHERE setting_key = $1 AND content->>'heroVideoSrc' = $2`,
      [STOREFRONT_KEY, expectedHeroSrc, JSON.stringify(patch)],
      client,
    );
    await query(
      `UPDATE storefront_draft SET content = content || $3::jsonb, version = version + 1
       WHERE setting_key = $1 AND content->>'heroVideoSrc' = $2`,
      [STOREFRONT_KEY, expectedHeroSrc, JSON.stringify(patch)],
      client,
    );
    return (live.rowCount ?? 0) === 1;
  }
}

export const storefrontRepository = new StorefrontRepository();
