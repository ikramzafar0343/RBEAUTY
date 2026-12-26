import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { apiRequest, publicApiRead } from "@/lib/api/client";
import { pathSegment } from "@/lib/api/path";
import { orderSchema } from "@/lib/api/schemas";
import { CACHE_LIFETIME_SECONDS, CACHE_TAGS } from "@/lib/cache-tags";
import { reportError } from "@/lib/errors/action-error";
import type { PaymentOptions } from "@/lib/payment-text";

/** The API may ask Stripe up to three times (read, cancel, re-read) before it answers. */
export const STRIPE_WRITE_TIMEOUT_MS = 25_000;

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
  /** What saving a different secret key switched off or on. */
  notices: z.array(z.string()).optional(),
});

export type PaymentSettings = z.infer<typeof paymentSettingsSchema>;

/** `open`: Stripe has not decided about the payment yet. */
const paymentStateSchema = z.object({ paymentStatus: z.string(), open: z.boolean() });

export const refundSchema = z.object({
  id: z.string(),
  amount: z.number(),
  reason: z.string(),
  status: z.string(),
  /** admin | stripe (made in the Stripe Dashboard) | dispute (lost) */
  source: z.string(),
  error: z.string().nullable(),
  createdAt: z.string(),
});

export type RefundRecord = z.infer<typeof refundSchema>;

const orderIdSchema = z.uuid();

const readPaymentConfig = unstable_cache(
  async (): Promise<PaymentConfig> => publicApiRead("/payments/config", paymentConfigSchema),
  ["payment-config"],
  { tags: [CACHE_TAGS.payments], revalidate: CACHE_LIFETIME_SECONDS.payments },
);

/** Neither method named: the wording points to checkout, which reads the real settings. */
const UNKNOWN_OPTIONS: PaymentOptions = { cardEnabled: false, codEnabled: false };

export const paymentService = {
  /** Checkout options; read per request (and counted per visitor) so an admin switch applies immediately. */
  config: async (): Promise<PaymentConfig> => apiRequest("GET", "/payments/config", { schema: paymentConfigSchema }),
  /** Methods for shop wording only: shared for a minute, and never a reason for a page to fail. */
  displayOptions: async (): Promise<PaymentOptions> => {
    try {
      const { cardEnabled, codEnabled } = await readPaymentConfig();
      return { cardEnabled, codEnabled };
    } catch (error) {
      reportError(error, "storefront.payment_options");
      return UNKNOWN_OPTIONS;
    }
  },
  cardSession: async (orderNumber: string, email: string): Promise<CardSession> =>
    apiRequest("POST", "/payments/card-session", { schema: cardSessionSchema, body: { orderNumber, email } }),
  /** Payment state for the confirmation page (its own, larger request limit). */
  status: async (orderNumber: string, email: string) =>
    apiRequest("POST", "/payments/status", { schema: paymentStateSchema, body: { orderNumber, email } }),
  /** Cancels an unpaid card order; a paid one comes back unchanged. */
  cancelCardOrder: async (orderNumber: string, email: string) =>
    apiRequest("POST", "/payments/card-cancel", { schema: orderSchema, body: { orderNumber, email }, timeoutMs: STRIPE_WRITE_TIMEOUT_MS }),
  settings: async () => apiRequest("GET", "/admin/payments/settings", { schema: paymentSettingsSchema }),
  saveKeys: async (body: { publishableKey?: string; secretKey?: string; webhookSecret?: string; confirmOpenPayments: boolean; version: number }) =>
    apiRequest("PUT", "/admin/payments/keys", { schema: paymentSettingsSchema, body, timeoutMs: STRIPE_WRITE_TIMEOUT_MS }),
  testConnection: async (version: number) =>
    apiRequest("POST", "/admin/payments/test", { schema: paymentSettingsSchema, body: { version } }),
  setupWebhook: async (version: number) =>
    apiRequest("POST", "/admin/payments/webhook", {
      schema: paymentSettingsSchema,
      body: { version },
      timeoutMs: STRIPE_WRITE_TIMEOUT_MS,
    }),
  setMethods: async (body: { codEnabled: boolean; cardEnabled: boolean; version: number }) =>
    apiRequest("PUT", "/admin/payments/methods", { schema: paymentSettingsSchema, body }),
  refunds: async (orderId: string) =>
    apiRequest("GET", `/admin/orders/${pathSegment(orderId, orderIdSchema)}/refunds`, { schema: z.array(refundSchema) }),
  refund: async (orderId: string, body: { amount: number; reason: string; requestKey: string }) =>
    apiRequest("POST", `/admin/orders/${pathSegment(orderId, orderIdSchema)}/refunds`, {
      schema: refundSchema,
      body,
      timeoutMs: STRIPE_WRITE_TIMEOUT_MS,
    }),
};
