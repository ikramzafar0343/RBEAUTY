import { z } from "zod";

import { emailSchema, searchText, uuidSchema } from "@/schemas/common";

/** Support chat contracts (backend-only; the BFF validates its own copies of the responses). */
export const SUPPORT_UPLOAD_BODY_BYTES = 14 * 1024 * 1024;

const body = z.string().trim().max(4000);
const version = z.number().int().min(1);

export const supportTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid chat token");

export const supportMessageSchema = z
  .object({
    clientMessageId: uuidSchema,
    body,
    attachmentIds: z.array(uuidSchema).max(5).default([]),
    after: uuidSchema.optional(),
  })
  .refine((value) => value.body.length > 0 || value.attachmentIds.length > 0, { message: "Write a message or add a file", path: ["body"] });

export const supportPollSchema = z.object({ after: uuidSchema.optional() });

export const supportContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  phone: z.string().trim().max(32).default(""),
});

export const supportRatingSchema = z.object({
  rating: z.enum(["good", "bad"]),
  comment: z.string().trim().max(1000).default(""),
});

export const supportSolvedSchema = z.object({ solved: z.boolean() });

export const supportUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  data: z.string().min(4),
});

export const supportIdParamSchema = z.object({ id: uuidSchema });

export const supportInboxQuerySchema = z.object({
  tab: z.enum(["waiting", "mine", "open", "assistant", "resolved"]).default("open"),
  search: z.string().transform((value) => searchText(value, 120)).default(""),
});

export const staffReplySchema = z
  .object({
    clientMessageId: uuidSchema,
    body,
    internal: z.boolean().default(false),
    attachmentIds: z.array(uuidSchema).max(5).default([]),
  })
  .refine((value) => value.body.length > 0 || value.attachmentIds.length > 0, { message: "Write a reply or add a file", path: ["body"] });

export const conversationStatusSchema = z.object({
  status: z.enum(["assigned", "waiting_customer", "resolved", "closed"]),
});

export const supportSettingsSchema = z.object({
  widgetEnabled: z.boolean(),
  assistantEnabled: z.boolean(),
  greeting: z.string().trim().min(1).max(500),
  handoffThreshold: z.number().int().min(1).max(50),
  emailOnReply: z.boolean(),
  aiEnabled: z.boolean(),
  activeProviderId: uuidSchema.nullable(),
  version,
});

export const faqSchema = z.object({
  id: uuidSchema.optional(),
  question: z.string().trim().min(3).max(300),
  phrasings: z.array(z.string().trim().min(2).max(200)).max(20).default([]),
  answer: z.string().trim().min(2).max(2000),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export const providerSchema = z.object({
  id: uuidSchema.optional(),
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["groq", "gemini", "deepseek", "openai_compatible"]),
  baseUrl: z.string().trim().max(300).optional(),
  model: z.string().trim().min(1).max(120),
  apiKey: z.string().trim().min(8).max(400).optional(),
  timeoutMs: z.number().int().min(1000).max(20_000).default(6000),
  maxTokens: z.number().int().min(32).max(2000).default(300),
  dailyCap: z.number().int().min(1).max(100_000).default(500),
});

export const savedReplySchema = z.object({
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(2000),
});
