import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment, productIdSchema } from "@/lib/api/path";

const attachmentSchema = z.object({ id: z.string(), fileName: z.string(), mimeType: z.string(), sizeBytes: z.number() });

export const supportMessageSchema = z.object({
  id: z.string(),
  clientMessageId: z.string().nullable(),
  author: z.enum(["customer", "assistant", "staff", "system"]),
  staffName: z.string(),
  body: z.string(),
  payload: z.unknown(),
  internal: z.boolean(),
  createdAt: z.string(),
  attachments: z.array(attachmentSchema),
});

export const supportConversationSchema = z.object({
  id: z.string(),
  status: z.string(),
  customerName: z.string(),
  customerEmail: z.string(),
  customerPhone: z.string(),
  assigneeName: z.string().nullable(),
  handoffReason: z.string().nullable(),
  handoffSummary: z.string().nullable(),
  verifiedOrderNumber: z.string().nullable(),
  rating: z.string().nullable(),
  ratingComment: z.string().nullable(),
  botMessageCount: z.number(),
  lastMessageAt: z.string(),
  staffReadAt: z.string().nullable(),
  customerReadAt: z.string().nullable(),
  createdAt: z.string(),
  version: z.number(),
});

export const supportStateSchema = z.object({
  conversation: supportConversationSchema.nullable(),
  messages: z.array(supportMessageSchema),
  visitorToken: z.string().nullable(),
});

const configSchema = z.object({
  widgetEnabled: z.boolean(),
  assistantEnabled: z.boolean(),
  greeting: z.string(),
  quickReplies: z.array(z.object({ label: z.string(), text: z.string() })),
});

const uploadSchema = z.object({
  attachment: attachmentSchema,
  conversationId: z.string().optional(),
  visitorToken: z.string().nullable().optional(),
});
const fileSchema = z.object({ fileName: z.string(), mimeType: z.string(), data: z.string() });
const okSchema = z.object({ ok: z.boolean() });

export type SupportState = z.infer<typeof supportStateSchema>;
export type SupportMessage = z.infer<typeof supportMessageSchema>;
export type SupportConversation = z.infer<typeof supportConversationSchema>;
export type SupportConfig = z.infer<typeof configSchema>;

function tokenHeader(token: string | undefined): Record<string, string> {
  return token ? { "X-Support-Token": token } : {};
}

function afterQuery(after: string | undefined): string {
  return after ? `?after=${encodeURIComponent(after)}` : "";
}

const UPLOAD_TIMEOUT_MS = 30_000;

/** Conversation and attachment ids are UUIDs (same validator as product ids). */
const seg = (id: string) => pathSegment(id, productIdSchema);

/** Customer side. `token` is the httpOnly chat cookie, forwarded as a header. */
export const supportApi = {
  config: () => apiRequest("GET", "/support/config", { schema: configSchema }),
  poll: (token: string | undefined, after?: string) =>
    apiRequest("GET", `/support/conversation${afterQuery(after)}`, { schema: supportStateSchema, headers: tokenHeader(token) }),
  send: (token: string | undefined, body: unknown) =>
    apiRequest("POST", "/support/messages", { schema: supportStateSchema, headers: tokenHeader(token), body, timeoutMs: 20_000 }),
  handoff: (token: string | undefined, after?: string) =>
    apiRequest("POST", "/support/handoff", { schema: supportStateSchema, headers: tokenHeader(token), body: after ? { after } : {} }),
  end: (token: string | undefined, after?: string) =>
    apiRequest("POST", "/support/end", { schema: supportStateSchema, headers: tokenHeader(token), body: after ? { after } : {} }),
  solved: (token: string | undefined, solved: boolean, after?: string) =>
    apiRequest("POST", `/support/solved${afterQuery(after)}`, { schema: supportStateSchema, headers: tokenHeader(token), body: { solved } }),
  contact: (token: string | undefined, body: unknown) =>
    apiRequest("POST", "/support/contact", { schema: supportStateSchema, headers: tokenHeader(token), body }),
  rating: (token: string | undefined, body: unknown) =>
    apiRequest("POST", "/support/rating", { schema: okSchema, headers: tokenHeader(token), body }),
  read: (token: string | undefined) => apiRequest("POST", "/support/read", { schema: okSchema, headers: tokenHeader(token), body: {} }),
  upload: (token: string | undefined, body: { fileName: string; mimeType: string; data: string }) =>
    apiRequest("POST", "/support/attachments", { schema: uploadSchema, headers: tokenHeader(token), body, timeoutMs: UPLOAD_TIMEOUT_MS }),
  file: (token: string | undefined, id: string) =>
    apiRequest("GET", `/support/attachments/${seg(id)}`, { schema: fileSchema, headers: tokenHeader(token), timeoutMs: UPLOAD_TIMEOUT_MS }),
};

export const inboxItemSchema = z.object({
  id: z.string(),
  customerName: z.string(),
  customerEmail: z.string(),
  status: z.string(),
  assigneeName: z.string().nullable(),
  mine: z.boolean(),
  handoffReason: z.string().nullable(),
  lastMessageAt: z.string(),
  preview: z.string(),
  unread: z.boolean(),
});
const adminStateSchema = z.object({ conversation: supportConversationSchema, messages: z.array(supportMessageSchema) });
export type InboxItem = z.infer<typeof inboxItemSchema>;
export type AdminSupportState = z.infer<typeof adminStateSchema>;

export const supportAdminApi = {
  list: (tab: string, search: string) =>
    apiRequest("GET", `/admin/support/conversations?tab=${encodeURIComponent(tab)}&search=${encodeURIComponent(search)}`, {
      schema: z.array(inboxItemSchema),
    }),
  unread: () => apiRequest("GET", "/admin/support/unread", { schema: z.object({ waiting: z.number(), unread: z.number() }) }),
  get: (id: string, after?: string) =>
    apiRequest("GET", `/admin/support/conversations/${seg(id)}${afterQuery(after)}`, { schema: adminStateSchema }),
  read: (id: string) => apiRequest("POST", `/admin/support/conversations/${seg(id)}/read`, { schema: okSchema, body: {} }),
  claim: (id: string) => apiRequest("POST", `/admin/support/conversations/${seg(id)}/claim`, { schema: adminStateSchema, body: {} }),
  reply: (id: string, body: unknown) =>
    apiRequest("POST", `/admin/support/conversations/${seg(id)}/messages`, { schema: adminStateSchema, body }),
  status: (id: string, status: string) =>
    apiRequest("POST", `/admin/support/conversations/${seg(id)}/status`, { schema: adminStateSchema, body: { status } }),
  upload: (id: string, body: { fileName: string; mimeType: string; data: string }) =>
    apiRequest("POST", `/admin/support/conversations/${seg(id)}/attachments`, { schema: uploadSchema, body, timeoutMs: UPLOAD_TIMEOUT_MS }),
  file: (id: string) => apiRequest("GET", `/admin/support/attachments/${seg(id)}`, { schema: fileSchema, timeoutMs: UPLOAD_TIMEOUT_MS }),
};
