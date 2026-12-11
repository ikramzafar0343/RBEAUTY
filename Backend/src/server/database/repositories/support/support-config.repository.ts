import type { PoolClient } from "pg";

import { query } from "@/server/database/query";

export type SupportSettingsRow = {
  widget_enabled: boolean;
  assistant_enabled: boolean;
  greeting: string;
  handoff_threshold: number;
  email_on_reply: boolean;
  ai_enabled: boolean;
  active_provider_id: string | null;
  version: number;
};

export type FaqRow = { id: string; question: string; phrasings: string[]; answer: string; active: boolean; sort_order: number };

export type ProviderRow = {
  id: string;
  name: string;
  kind: string;
  base_url: string;
  model: string;
  api_key_enc: string;
  api_key_last4: string;
  timeout_ms: number;
  max_tokens: number;
  daily_cap: number;
  usage_day: string;
  requests_today: number;
  failures_today: number;
  total_latency_ms_today: string;
  last_error: string | null;
};

export type SavedReplyRow = { id: string; title: string; body: string };

const PROVIDER_COLUMNS = `id, name, kind, base_url, model, api_key_enc, api_key_last4, timeout_ms, max_tokens, daily_cap,
  usage_day::text AS usage_day, requests_today, failures_today, total_latency_ms_today::text AS total_latency_ms_today, last_error`;

export class SupportConfigRepository {
  async settings(client?: PoolClient): Promise<SupportSettingsRow> {
    const result = await query<SupportSettingsRow>(
      `SELECT widget_enabled, assistant_enabled, greeting, handoff_threshold, email_on_reply, ai_enabled, active_provider_id, version
       FROM support_settings WHERE id = 1`,
      [],
      client,
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("support_settings row is missing (migration 0028)");
    }
    return row;
  }

  async saveSettings(
    input: Omit<SupportSettingsRow, "version">,
    version: number,
    client: PoolClient,
  ): Promise<SupportSettingsRow | null> {
    const result = await query<SupportSettingsRow>(
      `UPDATE support_settings SET widget_enabled = $2, assistant_enabled = $3, greeting = $4, handoff_threshold = $5,
         email_on_reply = $6, ai_enabled = $7, active_provider_id = $8, version = version + 1, updated_at = now()
       WHERE id = 1 AND version = $1
       RETURNING widget_enabled, assistant_enabled, greeting, handoff_threshold, email_on_reply, ai_enabled, active_provider_id, version`,
      [
        version,
        input.widget_enabled,
        input.assistant_enabled,
        input.greeting,
        input.handoff_threshold,
        input.email_on_reply,
        input.ai_enabled,
        input.active_provider_id,
      ],
      client,
    );
    return result.rows[0] ?? null;
  }

  async listFaq(activeOnly: boolean): Promise<FaqRow[]> {
    const result = await query<FaqRow>(
      `SELECT id, question, phrasings, answer, active, sort_order FROM support_faq
       WHERE ($1::boolean = false OR active) ORDER BY sort_order ASC, question ASC LIMIT 500`,
      [activeOnly],
    );
    return result.rows;
  }

  async upsertFaq(input: { id?: string | undefined; question: string; phrasings: string[]; answer: string; active: boolean; sortOrder: number }): Promise<FaqRow | null> {
    const result = input.id
      ? await query<FaqRow>(
          `UPDATE support_faq SET question = $2, phrasings = $3, answer = $4, active = $5, sort_order = $6, updated_at = now()
           WHERE id = $1 RETURNING id, question, phrasings, answer, active, sort_order`,
          [input.id, input.question, input.phrasings, input.answer, input.active, input.sortOrder],
        )
      : await query<FaqRow>(
          `INSERT INTO support_faq (question, phrasings, answer, active, sort_order) VALUES ($1, $2, $3, $4, $5)
           RETURNING id, question, phrasings, answer, active, sort_order`,
          [input.question, input.phrasings, input.answer, input.active, input.sortOrder],
        );
    return result.rows[0] ?? null;
  }

  async deleteFaq(id: string): Promise<boolean> {
    return ((await query(`DELETE FROM support_faq WHERE id = $1`, [id])).rowCount ?? 0) === 1;
  }

  async unmatched(limit: number): Promise<Array<{ question: string; created_at: Date }>> {
    const result = await query<{ question: string; created_at: Date }>(
      `SELECT question, created_at FROM support_unmatched_question ORDER BY created_at DESC LIMIT $1`,
      [limit],
    );
    return result.rows;
  }

  async listProviders(): Promise<ProviderRow[]> {
    return (await query<ProviderRow>(`SELECT ${PROVIDER_COLUMNS} FROM ai_provider ORDER BY created_at ASC`)).rows;
  }

  async findProvider(id: string, client?: PoolClient): Promise<ProviderRow | null> {
    return (await query<ProviderRow>(`SELECT ${PROVIDER_COLUMNS} FROM ai_provider WHERE id = $1`, [id], client)).rows[0] ?? null;
  }

  async upsertProvider(input: {
    id?: string | undefined;
    name: string;
    kind: string;
    baseUrl: string;
    model: string;
    apiKeyEnc?: string | undefined;
    apiKeyLast4?: string | undefined;
    timeoutMs: number;
    maxTokens: number;
    dailyCap: number;
  }): Promise<ProviderRow | null> {
    const params = [input.name, input.kind, input.baseUrl, input.model, input.timeoutMs, input.maxTokens, input.dailyCap];
    const result = input.id
      ? await query<ProviderRow>(
          `UPDATE ai_provider SET name = $2, kind = $3, base_url = $4, model = $5, timeout_ms = $6, max_tokens = $7,
             daily_cap = $8, api_key_enc = coalesce($9, api_key_enc), api_key_last4 = coalesce($10, api_key_last4), updated_at = now()
           WHERE id = $1 RETURNING ${PROVIDER_COLUMNS}`,
          [input.id, ...params, input.apiKeyEnc ?? null, input.apiKeyLast4 ?? null],
        )
      : await query<ProviderRow>(
          `INSERT INTO ai_provider (name, kind, base_url, model, timeout_ms, max_tokens, daily_cap, api_key_enc, api_key_last4)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${PROVIDER_COLUMNS}`,
          [...params, input.apiKeyEnc ?? "", input.apiKeyLast4 ?? ""],
        );
    return result.rows[0] ?? null;
  }

  async deleteProvider(id: string): Promise<boolean> {
    return ((await query(`DELETE FROM ai_provider WHERE id = $1`, [id])).rowCount ?? 0) === 1;
  }

  /** Atomically takes one request from today's cap (the counter resets on a new day). */
  async takeProviderQuota(id: string): Promise<boolean> {
    const result = await query(
      `UPDATE ai_provider SET
         requests_today = CASE WHEN usage_day = CURRENT_DATE THEN requests_today + 1 ELSE 1 END,
         failures_today = CASE WHEN usage_day = CURRENT_DATE THEN failures_today ELSE 0 END,
         total_latency_ms_today = CASE WHEN usage_day = CURRENT_DATE THEN total_latency_ms_today ELSE 0 END,
         usage_day = CURRENT_DATE
       WHERE id = $1 AND (usage_day <> CURRENT_DATE OR requests_today < daily_cap)`,
      [id],
    );
    return (result.rowCount ?? 0) === 1;
  }

  async recordProviderResult(id: string, input: { latencyMs: number; error: string | null }): Promise<void> {
    await query(
      `UPDATE ai_provider SET total_latency_ms_today = total_latency_ms_today + $2,
         failures_today = failures_today + CASE WHEN $3::text IS NULL THEN 0 ELSE 1 END,
         last_error = coalesce($3, last_error)
       WHERE id = $1`,
      [id, Math.round(input.latencyMs), input.error],
    );
  }

  async savedReplies(): Promise<SavedReplyRow[]> {
    return (await query<SavedReplyRow>(`SELECT id, title, body FROM support_saved_reply ORDER BY title ASC LIMIT 200`)).rows;
  }

  async addSavedReply(title: string, body: string): Promise<SavedReplyRow | null> {
    return (
      (await query<SavedReplyRow>(`INSERT INTO support_saved_reply (title, body) VALUES ($1, $2) RETURNING id, title, body`, [title, body])).rows[0] ??
      null
    );
  }

  async deleteSavedReply(id: string): Promise<boolean> {
    return ((await query(`DELETE FROM support_saved_reply WHERE id = $1`, [id])).rowCount ?? 0) === 1;
  }
}

export const supportConfigRepository = new SupportConfigRepository();
