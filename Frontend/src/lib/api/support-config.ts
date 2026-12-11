import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";

export const supportSettingsSchema = z.object({
  widgetEnabled: z.boolean(),
  assistantEnabled: z.boolean(),
  greeting: z.string(),
  handoffThreshold: z.number(),
  emailOnReply: z.boolean(),
  aiEnabled: z.boolean(),
  activeProviderId: z.string().nullable(),
  version: z.number(),
});
export const faqSchema = z.object({
  id: z.string(),
  question: z.string(),
  phrasings: z.array(z.string()),
  answer: z.string(),
  active: z.boolean(),
  sort_order: z.number(),
});
export const providerSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.string(),
  baseUrl: z.string(),
  model: z.string(),
  apiKeyLast4: z.string(),
  timeoutMs: z.number(),
  maxTokens: z.number(),
  dailyCap: z.number(),
  requestsToday: z.number(),
  failuresToday: z.number(),
  averageLatencyMs: z.number().nullable(),
  lastError: z.string().nullable(),
});
const savedReplySchema = z.object({ id: z.string(), title: z.string(), body: z.string() });
const okSchema = z.object({ ok: z.boolean() });
const testSchema = z.object({ ok: z.boolean(), latencyMs: z.number(), reply: z.string().nullable(), error: z.string().nullable() });

export type SupportSettings = z.infer<typeof supportSettingsSchema>;
export type FaqEntry = z.infer<typeof faqSchema>;
export type AiProvider = z.infer<typeof providerSchema>;
export type SavedReply = z.infer<typeof savedReplySchema>;
export type ProviderTest = z.infer<typeof testSchema>;

const seg = (id: string) => pathSegment(id, z.uuid());

/** Admin chat configuration: settings, FAQ answers, AI providers, saved replies. */
export const supportConfigApi = {
  settings: () => apiRequest("GET", "/admin/support/settings", { schema: supportSettingsSchema }),
  saveSettings: (body: unknown) => apiRequest("PUT", "/admin/support/settings", { schema: supportSettingsSchema, body }),
  faq: () => apiRequest("GET", "/admin/support/faq", { schema: z.array(faqSchema) }),
  saveFaq: (body: unknown) => apiRequest("POST", "/admin/support/faq", { schema: faqSchema, body }),
  deleteFaq: (id: string) => apiRequest("DELETE", `/admin/support/faq/${seg(id)}`, { schema: okSchema }),
  unmatched: () => apiRequest("GET", "/admin/support/unmatched", { schema: z.array(z.object({ question: z.string(), createdAt: z.string() })) }),
  providers: () => apiRequest("GET", "/admin/support/providers", { schema: z.array(providerSchema) }),
  saveProvider: (body: unknown) => apiRequest("POST", "/admin/support/providers", { schema: providerSchema, body, timeoutMs: 15_000 }),
  deleteProvider: (id: string) => apiRequest("DELETE", `/admin/support/providers/${seg(id)}`, { schema: okSchema }),
  testProvider: (id: string) => apiRequest("POST", `/admin/support/providers/${seg(id)}/test`, { schema: testSchema, body: {}, timeoutMs: 25_000 }),
  savedReplies: () => apiRequest("GET", "/admin/support/saved-replies", { schema: z.array(savedReplySchema) }),
  addSavedReply: (body: unknown) => apiRequest("POST", "/admin/support/saved-replies", { schema: savedReplySchema, body }),
  deleteSavedReply: (id: string) => apiRequest("DELETE", `/admin/support/saved-replies/${seg(id)}`, { schema: okSchema }),
};
