import "server-only";

import { z } from "zod";

import { apiRequest, publicApiRead } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { orderSchema } from "@/lib/api/schemas";

/** The API may ask Stripe up to three times (read, cancel, re-read) before it answers. */
const CARD_CANCEL_TIMEOUT_MS = 25_000;

export const paymentConfigSchema = z.object({
  codEnabled: z.boolean(),
  cardEnabled: z.boolean(),
  publishableKey: z.string().nullable(),
});

export type PaymentConfig = z.infer<typeof paymentConfigSchema>;

const cardSessionSchema = z.object({
  orderNumber: z.string(),
  paymentStatus: z.string(),
  clientSecret: z.string().nullable(),
  publishableKey: z.string().nullable(),
  amount: z.number(),
  currency: z.string(),
});

export type CardSession = z.infer<typeof cardSessionSchema>;

export const paymentSettingsSchema = z.object({
  codEnabled: z.boolean(),
  stripeEnabled: z.boolean(),
  stripeMode: z.enum(["test", "live"]).nullable(),
  publishableKey: z.string(),
  secretKeyLast4: z.string(),
  webhookSecretLast4: z.string(),
  webhookConfigured: z.boolean(),
  webhookUrl: z.string(),
  accountId: z.string().nullable(),
  accountName: z.string(),
  verifiedAt: z.string().nullable(),
  version: z.number(),
  chargesEnabled: z.boolean().optional(),
});

export type PaymentSettings = z.infer<typeof paymentSettingsSchema>;

const refundSchema = z.object({
  id: z.string(),
  amount: z.number(),
  reason: z.string(),
  status: z.string(),
  error: z.string().nullable(),
  createdAt: z.string(),
});

export type RefundRecord = z.infer<typeof refundSchema>;

const orderIdSchema = z.uuid();

export const paymentService = {
  /** Checkout options; read per request so an admin switch applies immediately. */
  config: async (): Promise<PaymentConfig> => publicApiRead("/payments/config", paymentConfigSchema),
  cardSession: async (orderNumber: string, email: string): Promise<CardSession> =>
    apiRequest("POST", "/payments/card-session", { schema: cardSessionSchema, body: { orderNumber, email } }),
  /** Cancels an unpaid card order; a paid one comes back unchanged. */
  cancelCardOrder: async (orderNumber: string, email: string) =>
    apiRequest("POST", "/payments/card-cancel", { schema: orderSchema, body: { orderNumber, email }, timeoutMs: CARD_CANCEL_TIMEOUT_MS }),
  settings: async () => apiRequest("GET", "/admin/payments/settings", { schema: paymentSettingsSchema }),
  saveKeys: async (body: { publishableKey?: string; secretKey?: string; webhookSecret?: string; version: number }) =>
    apiRequest("PUT", "/admin/payments/keys", { schema: paymentSettingsSchema, body }),
  testConnection: async (version: number) =>
    apiRequest("POST", "/admin/payments/test", { schema: paymentSettingsSchema, body: { version } }),
  setupWebhook: async (version: number) =>
    apiRequest("POST", "/admin/payments/webhook", { schema: paymentSettingsSchema, body: { version } }),
  setMethods: async (body: { codEnabled: boolean; cardEnabled: boolean; version: number }) =>
    apiRequest("PUT", "/admin/payments/methods", { schema: paymentSettingsSchema, body }),
  refunds: async (orderId: string) =>
    apiRequest("GET", `/admin/orders/${pathSegment(orderId, orderIdSchema)}/refunds`, { schema: z.array(refundSchema) }),
  refund: async (orderId: string, body: { amount: number; reason: string; requestKey: string }) =>
    apiRequest("POST", `/admin/orders/${pathSegment(orderId, orderIdSchema)}/refunds`, { schema: refundSchema, body }),
};
