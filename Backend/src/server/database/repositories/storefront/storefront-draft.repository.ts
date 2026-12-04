import type { PoolClient } from "pg";

import { query } from "@/server/database/query";
import {
  SETTINGS_COLUMNS,
  settingsParams,
  STOREFRONT_KEY,
  type StorefrontSettingsColumns,
  type StorefrontWrite,
} from "@/server/database/repositories/storefront/storefront.repository";

export type StorefrontDraftRow = StorefrontSettingsColumns & {
  updated_at: Date;
  published_at: Date;
  has_unpublished_changes: boolean;
};

const DRAFT_COLUMNS = SETTINGS_COLUMNS.split(",")
  .map((column) => `d.${column.trim()}`)
  .join(", ");

const COMPARED = [
  "currency",
  "standard_shipping_fee",
  "free_shipping_threshold",
  "free_shipping_enabled",
  "tax_enabled",
  "tax_rate",
  "tax_label",
  "theme",
  "content",
] as const;

const HAS_CHANGES = `(${COMPARED.map((column) => `d.${column}`).join(", ")})
  IS DISTINCT FROM (${COMPARED.map((column) => `s.${column}`).join(", ")})`;

/** Admin working copy of the storefront (contract #5). */
export class StorefrontDraftRepository {
  async findState(client?: PoolClient, options: { forUpdate?: boolean } = {}): Promise<StorefrontDraftRow | null> {
    const result = await query<StorefrontDraftRow>(
      `SELECT ${DRAFT_COLUMNS}, d.updated_at, s.published_at, ${HAS_CHANGES} AS has_unpublished_changes
       FROM storefront_draft d
       INNER JOIN storefront_setting s ON s.setting_key = d.setting_key
       WHERE d.setting_key = $1
       ${options.forUpdate ? "FOR UPDATE OF d" : ""}`,
      [STOREFRONT_KEY],
      client,
    );
    return result.rows[0] ?? null;
  }

  /** Creates the draft from the live row when none exists (first save on a fresh database). */
  async createFromLive(actorId: string, client: PoolClient): Promise<boolean> {
    const result = await query(
      `INSERT INTO storefront_draft (
         setting_key, currency, standard_shipping_fee, free_shipping_threshold, free_shipping_enabled,
         tax_enabled, tax_rate, tax_label, theme, content, updated_by
       )
       SELECT setting_key, currency, standard_shipping_fee, free_shipping_threshold, free_shipping_enabled,
              tax_enabled, tax_rate, tax_label, theme, content, $2
       FROM storefront_setting
       WHERE setting_key = $1
       ON CONFLICT (setting_key) DO NOTHING`,
      [STOREFRONT_KEY, actorId],
      client,
    );
    return (result.rowCount ?? 0) === 1;
  }

  /** Compare-and-swap on version. Returns false when the version is stale. */
  async save(input: StorefrontWrite, expectedVersion: number, actorId: string, client: PoolClient): Promise<boolean> {
    const result = await query(
      `UPDATE storefront_draft SET
         currency = $1, standard_shipping_fee = $2, free_shipping_threshold = $3, free_shipping_enabled = $4,
         tax_enabled = $5, tax_rate = $6, tax_label = $7, theme = $8::jsonb, content = $9::jsonb,
         updated_by = $12, version = version + 1
       WHERE setting_key = $10 AND version = $11`,
      [...settingsParams(input), STOREFRONT_KEY, expectedVersion, actorId],
      client,
    );
    return (result.rowCount ?? 0) === 1;
  }

  /** Copies the live row over the draft (discard, or after a legacy direct publish). */
  async resetToLive(actorId: string, client: PoolClient): Promise<void> {
    await query(
      `UPDATE storefront_draft d SET
         currency = s.currency,
         standard_shipping_fee = s.standard_shipping_fee,
         free_shipping_threshold = s.free_shipping_threshold,
         free_shipping_enabled = s.free_shipping_enabled,
         tax_enabled = s.tax_enabled,
         tax_rate = s.tax_rate,
         tax_label = s.tax_label,
         theme = s.theme,
         content = s.content,
         updated_by = $2,
         version = d.version + 1
       FROM storefront_setting s
       WHERE d.setting_key = $1 AND s.setting_key = d.setting_key`,
      [STOREFRONT_KEY, actorId],
      client,
    );
  }
}

export const storefrontDraftRepository = new StorefrontDraftRepository();
