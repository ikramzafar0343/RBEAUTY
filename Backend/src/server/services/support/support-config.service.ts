import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { openSecret, sealSecret, secretHint } from "@/lib/secret-box";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import {
  type ProviderRow,
  supportConfigRepository,
  type SupportSettingsRow,
} from "@/server/database/repositories/support/support-config.repository";
import { AiProviderError, type AiProviderKind, assertPublicHttpsUrl, chatCompletion, DEFAULT_BASE_URLS } from "@/server/support/ai-client";

export type SupportSettingsView = {
  readonly widgetEnabled: boolean;
  readonly assistantEnabled: boolean;
  readonly greeting: string;
  readonly handoffThreshold: number;
  readonly emailOnReply: boolean;
  readonly aiEnabled: boolean;
  readonly activeProviderId: string | null;
  readonly version: number;
};

export type ProviderView = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly apiKeyLast4: string;
  readonly timeoutMs: number;
  readonly maxTokens: number;
  readonly dailyCap: number;
  readonly requestsToday: number;
  readonly failuresToday: number;
  readonly averageLatencyMs: number | null;
  readonly lastError: string | null;
};

function settingsView(row: SupportSettingsRow): SupportSettingsView {
  return {
    widgetEnabled: row.widget_enabled,
    assistantEnabled: row.assistant_enabled,
    greeting: row.greeting,
    handoffThreshold: row.handoff_threshold,
    emailOnReply: row.email_on_reply,
    aiEnabled: row.ai_enabled,
    activeProviderId: row.active_provider_id,
    version: row.version,
  };
}

function providerView(row: ProviderRow): ProviderView {
  const today = row.usage_day === new Date().toISOString().slice(0, 10);
  const requests = today ? row.requests_today : 0;
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    baseUrl: row.base_url,
    model: row.model,
    apiKeyLast4: row.api_key_last4,
    timeoutMs: row.timeout_ms,
    maxTokens: row.max_tokens,
    dailyCap: row.daily_cap,
    requestsToday: requests,
    failuresToday: today ? row.failures_today : 0,
    averageLatencyMs: today && requests > 0 ? Math.round(Number(row.total_latency_ms_today) / requests) : null,
    lastError: row.last_error,
  };
}

export type ProviderInput = {
  id?: string | undefined;
  name: string;
  kind: AiProviderKind;
  baseUrl?: string | undefined;
  model: string;
  apiKey?: string | undefined;
  timeoutMs: number;
  maxTokens: number;
  dailyCap: number;
};

export const supportConfigService = {
  async settings(): Promise<SupportSettingsView> {
    return settingsView(await supportConfigRepository.settings());
  },

  async saveSettings(actor: AuditActor, input: Omit<SupportSettingsView, "version"> & { version: number }): Promise<SupportSettingsView> {
    if (input.aiEnabled && !input.activeProviderId) {
      throw AppError.validation([{ field: "activeProviderId", message: "Choose an AI provider before turning AI on." }]);
    }
    return withTransaction(async (client) => {
      const before = await supportConfigRepository.settings(client);
      const after = await supportConfigRepository.saveSettings(
        {
          widget_enabled: input.widgetEnabled,
          assistant_enabled: input.assistantEnabled,
          greeting: input.greeting,
          handoff_threshold: input.handoffThreshold,
          email_on_reply: input.emailOnReply,
          ai_enabled: input.aiEnabled,
          active_provider_id: input.activeProviderId,
        },
        input.version,
        client,
      );
      if (!after) {
        throw domainErrors.versionConflict("Support settings");
      }
      await adminAuditRepository.record(
        { actor, action: "support.settings_saved", entityType: "support_settings", entityId: "1", before: settingsView(before), after: settingsView(after) },
        client,
      );
      return settingsView(after);
    });
  },

  async faq() {
    return supportConfigRepository.listFaq(false);
  },

  async saveFaq(input: { id?: string | undefined; question: string; phrasings: string[]; answer: string; active: boolean; sortOrder: number }) {
    const row = await supportConfigRepository.upsertFaq(input);
    if (!row) {
      throw AppError.notFound("FAQ entry not found");
    }
    return row;
  },

  async deleteFaq(id: string) {
    if (!(await supportConfigRepository.deleteFaq(id))) {
      throw AppError.notFound("FAQ entry not found");
    }
  },

  async unmatched() {
    return (await supportConfigRepository.unmatched(100)).map((row) => ({ question: row.question, createdAt: row.created_at.toISOString() }));
  },

  async providers(): Promise<ProviderView[]> {
    return (await supportConfigRepository.listProviders()).map(providerView);
  },

  /** Adds or edits a provider. The key is encrypted; leaving it blank on edit keeps the saved key. */
  async saveProvider(actor: AuditActor, input: ProviderInput): Promise<ProviderView> {
    const baseUrl = input.kind === "openai_compatible" ? (input.baseUrl ?? "").trim() : (input.baseUrl?.trim() || DEFAULT_BASE_URLS[input.kind]);
    try {
      await assertPublicHttpsUrl(baseUrl);
    } catch (error) {
      throw AppError.validation([{ field: "baseUrl", message: error instanceof Error ? error.message : "Invalid URL" }]);
    }
    if (!input.id && !input.apiKey) {
      throw AppError.validation([{ field: "apiKey", message: "Paste the API key." }]);
    }
    const row = await supportConfigRepository.upsertProvider({
      ...input,
      baseUrl,
      ...(input.apiKey ? { apiKeyEnc: sealSecret(input.apiKey), apiKeyLast4: secretHint(input.apiKey) } : {}),
    });
    if (!row) {
      throw AppError.notFound("Provider not found");
    }
    await withTransaction(async (client) => {
      await adminAuditRepository.record(
        { actor, action: input.id ? "support.provider_updated" : "support.provider_added", entityType: "support_settings", entityId: row.id, before: null, after: { name: row.name, kind: row.kind, model: row.model } },
        client,
      );
    });
    return providerView(row);
  },

  async deleteProvider(id: string) {
    if (!(await supportConfigRepository.deleteProvider(id))) {
      throw AppError.notFound("Provider not found");
    }
  },

  /** Sends a harmless prompt and reports success, latency or the provider's exact error. */
  async testProvider(id: string): Promise<{ ok: boolean; latencyMs: number; reply: string | null; error: string | null }> {
    const row = await supportConfigRepository.findProvider(id);
    if (!row) {
      throw AppError.notFound("Provider not found");
    }
    const started = Date.now();
    try {
      const reply = await chatCompletion({
        baseUrl: row.base_url,
        apiKey: openSecret(row.api_key_enc),
        model: row.model,
        maxTokens: 20,
        timeoutMs: Math.max(row.timeout_ms, 8000),
        messages: [{ role: "user", content: "Reply with the single word: ready" }],
      });
      return { ok: true, latencyMs: Date.now() - started, reply, error: null };
    } catch (error) {
      if (error instanceof AiProviderError) {
        return { ok: false, latencyMs: Date.now() - started, reply: null, error: error.message };
      }
      throw error;
    }
  },

  async savedReplies() {
    return supportConfigRepository.savedReplies();
  },

  async addSavedReply(title: string, body: string) {
    const row = await supportConfigRepository.addSavedReply(title, body);
    if (!row) {
      throw new Error("Saved reply insert returned no row");
    }
    return row;
  },

  async deleteSavedReply(id: string) {
    if (!(await supportConfigRepository.deleteSavedReply(id))) {
      throw AppError.notFound("Saved reply not found");
    }
  },
};
