import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type PaymentSettingsRow = {
  cod_enabled: boolean;
  stripe_enabled: boolean;
  stripe_publishable_key: string;
  stripe_secret_key_enc: string | null;
  stripe_secret_key_last4: string;
  stripe_webhook_secret_enc: string | null;
  stripe_webhook_secret_last4: string;
  stripe_webhook_endpoint_id: string | null;
  stripe_account_id: string | null;
  stripe_account_name: string;
  stripe_verified_at: Date | null;
  version: number;
  updated_at: Date;
};

const COLUMNS = `cod_enabled, stripe_enabled, stripe_publishable_key, stripe_secret_key_enc, stripe_secret_key_last4,
  stripe_webhook_secret_enc, stripe_webhook_secret_last4, stripe_webhook_endpoint_id, stripe_account_id,
  stripe_account_name, stripe_verified_at, version, updated_at`;

const WRITABLE_COLUMNS = new Set(
  COLUMNS.split(",")
    .map((column) => column.trim())
    .filter((column) => column !== "version" && column !== "updated_at"),
);

/** Column → value for a partial update. Keys are fixed by this module (never user input). */
export type PaymentSettingsPatch = Partial<Omit<PaymentSettingsRow, "version" | "updated_at">>;

export class PaymentSettingsRepository {
  async get(client?: PoolClient, options: { lock?: "update" | "share" } = {}): Promise<PaymentSettingsRow> {
    const lock = options.lock ? ` FOR ${options.lock === "update" ? "UPDATE" : "SHARE"}` : "";
    const result = await query<PaymentSettingsRow>(
      `SELECT ${COLUMNS} FROM payment_settings WHERE id = 1${lock}`,
      [],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("payment_settings row is missing (migration 0027)");
    }
    return row;
  }

  /** Compare-and-swap on `version`; null when another admin saved first. */
  async update(patch: PaymentSettingsPatch, version: number, client: PoolClient): Promise<PaymentSettingsRow | null> {
    const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
    for (const [column] of entries) {
      if (!WRITABLE_COLUMNS.has(column)) {
        throw new Error(`Refusing to write unknown payment_settings column ${column}`);
      }
    }
    if (entries.length === 0) {
      return this.get(client);
    }
    const sets = entries.map(([column], index) => `${column} = $${index + 2}`);
    const result = await query<PaymentSettingsRow>(
      `UPDATE payment_settings SET ${sets.join(", ")}, version = version + 1, updated_at = now()
       WHERE id = 1 AND version = $1
       RETURNING ${COLUMNS}`,
      [version, ...entries.map(([, value]) => value)],
      client,
    );
    return result.rows[0] ?? null;
  }
}

export const paymentSettingsRepository = new PaymentSettingsRepository();
