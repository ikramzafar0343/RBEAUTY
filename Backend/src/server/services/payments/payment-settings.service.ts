import { randomUUID } from "node:crypto";

import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { openSecret, sealSecret, secretHint } from "@/lib/secret-box";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import {
  type PaymentSettingsPatch,
  paymentSettingsRepository,
  type PaymentSettingsRow,
} from "@/server/database/repositories/payment/payment-settings.repository";
import { STRIPE_WEBHOOK_EVENTS, stripeApi, StripeApiError } from "@/server/payments/stripe-client";
import { ERROR_CODES } from "@/types/api";

export type StripeMode = "test" | "live";

export type PaymentSettingsView = {
  readonly codEnabled: boolean;
  readonly stripeEnabled: boolean;
  readonly stripeMode: StripeMode | null;
  readonly publishableKey: string;
  readonly secretKeyLast4: string;
  readonly webhookSecretLast4: string;
  readonly webhookConfigured: boolean;
  readonly webhookUrl: string;
  readonly accountId: string | null;
  readonly accountName: string;
  readonly verifiedAt: string | null;
  readonly version: number;
};

export type PublicPaymentConfig = {
  readonly codEnabled: boolean;
  readonly cardEnabled: boolean;
  readonly publishableKey: string | null;
};

const PUBLISHABLE = /^pk_(test|live)_[A-Za-z0-9]{10,200}$/;
const SECRET = /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,200}$/;
const WEBHOOK = /^whsec_[A-Za-z0-9+/=]{10,200}$/;

function modeOf(key: string): StripeMode | null {
  return /_(test)_/.test(key) ? "test" : /_(live)_/.test(key) ? "live" : null;
}

export function stripeWebhookUrl(): string {
  return `${getEnv().APP_URL.replace(/\/$/, "")}/webhooks/stripe`;
}

function toView(row: PaymentSettingsRow): PaymentSettingsView {
  return {
    codEnabled: row.cod_enabled,
    stripeEnabled: row.stripe_enabled,
    stripeMode: row.stripe_publishable_key ? modeOf(row.stripe_publishable_key) : null,
    publishableKey: row.stripe_publishable_key,
    secretKeyLast4: row.stripe_secret_key_last4,
    webhookSecretLast4: row.stripe_webhook_secret_last4,
    webhookConfigured: row.stripe_webhook_secret_enc !== null,
    webhookUrl: stripeWebhookUrl(),
    accountId: row.stripe_account_id,
    accountName: row.stripe_account_name,
    verifiedAt: row.stripe_verified_at?.toISOString() ?? null,
    version: row.version,
  };
}

function auditView(row: PaymentSettingsRow): Record<string, unknown> {
  const view = toView(row);
  return { ...view, publishableKey: view.publishableKey ? `…${secretHint(view.publishableKey)}` : "" };
}

/** CHECK constraints on payment_settings → user-facing validation messages. */
function mapSettingsConstraint(error: unknown): never {
  const constraint = typeof error === "object" && error ? (error as { constraint?: string }).constraint : undefined;
  if (constraint === "payment_settings_one_method") {
    throw AppError.validation([{ field: "codEnabled", message: "Keep at least one payment method switched on." }]);
  }
  if (constraint === "payment_settings_stripe_ready") {
    throw AppError.validation([
      { field: "stripeEnabled", message: "Save the keys, run Connect and test, and set up the webhook before turning cards on." },
    ]);
  }
  throw error;
}

async function save(actor: AuditActor, version: number, action: string, patch: PaymentSettingsPatch): Promise<PaymentSettingsView> {
  return withTransaction(async (client) => {
    const before = await paymentSettingsRepository.get(client, { forUpdate: true });
    let after: PaymentSettingsRow | null;
    try {
      after = await paymentSettingsRepository.update(patch, version, client);
    } catch (error) {
      mapSettingsConstraint(error);
    }
    if (!after) {
      throw domainErrors.versionConflict("Payment settings");
    }
    await adminAuditRepository.record(
      { actor, action, entityType: "payment_settings", entityId: "1", before: auditView(before), after: auditView(after) },
      client,
    );
    return toView(after);
  });
}

export const paymentSettingsService = {
  async view(): Promise<PaymentSettingsView> {
    return toView(await paymentSettingsRepository.get());
  },

  async publicConfig(): Promise<PublicPaymentConfig> {
    const row = await paymentSettingsRepository.get();
    return {
      codEnabled: row.cod_enabled,
      cardEnabled: row.stripe_enabled,
      publishableKey: row.stripe_enabled ? row.stripe_publishable_key : null,
    };
  },

  /** Secret key for server-side Stripe calls; throws when card payments are not configured. */
  async secretKey(): Promise<string> {
    const row = await paymentSettingsRepository.get();
    if (!row.stripe_secret_key_enc) {
      throw new AppError("Card payments are not configured", 503, ERROR_CODES.SERVICE_UNAVAILABLE);
    }
    return openSecret(row.stripe_secret_key_enc);
  },

  async webhookSecret(): Promise<string | null> {
    const row = await paymentSettingsRepository.get();
    return row.stripe_webhook_secret_enc ? openSecret(row.stripe_webhook_secret_enc) : null;
  },

  /** Saves any provided key. A new secret key needs a new test (and switches cards off until then). */
  async saveKeys(
    actor: AuditActor,
    input: { publishableKey?: string | undefined; secretKey?: string | undefined; webhookSecret?: string | undefined; version: number },
  ): Promise<PaymentSettingsView> {
    const current = await paymentSettingsRepository.get();
    const patch: PaymentSettingsPatch = {};
    const fields: Array<{ field: string; message: string }> = [];
    if (input.publishableKey !== undefined) {
      if (!PUBLISHABLE.test(input.publishableKey)) {
        fields.push({ field: "publishableKey", message: "Paste the publishable key (starts with pk_test_ or pk_live_)." });
      }
      patch.stripe_publishable_key = input.publishableKey;
    }
    if (input.secretKey !== undefined) {
      if (!SECRET.test(input.secretKey)) {
        fields.push({ field: "secretKey", message: "Paste the secret key (starts with sk_test_, sk_live_ or rk_)." });
      } else {
        patch.stripe_secret_key_enc = sealSecret(input.secretKey);
        patch.stripe_secret_key_last4 = secretHint(input.secretKey);
        patch.stripe_verified_at = null;
        patch.stripe_enabled = false;
        patch.cod_enabled = true;
      }
    }
    if (input.webhookSecret !== undefined) {
      if (!WEBHOOK.test(input.webhookSecret)) {
        fields.push({ field: "webhookSecret", message: "Paste the webhook signing secret (starts with whsec_)." });
      } else {
        patch.stripe_webhook_secret_enc = sealSecret(input.webhookSecret);
        patch.stripe_webhook_secret_last4 = secretHint(input.webhookSecret);
      }
    }
    const publishable = patch.stripe_publishable_key ?? current.stripe_publishable_key;
    if (input.secretKey && publishable && SECRET.test(input.secretKey) && modeOf(publishable) !== modeOf(input.secretKey)) {
      fields.push({ field: "secretKey", message: "Use keys from the same mode (both test or both live)." });
    }
    if (input.publishableKey !== undefined && input.secretKey === undefined && current.stripe_secret_key_enc) {
      if (modeOf(openSecret(current.stripe_secret_key_enc)) !== modeOf(input.publishableKey)) {
        fields.push({ field: "publishableKey", message: "Use keys from the same mode as the saved secret key." });
      }
    }
    if (fields.length > 0) {
      throw AppError.validation(fields);
    }
    return save(actor, input.version, "payments.keys_saved", patch);
  },

  /** Calls Stripe with the saved secret key and records the account it belongs to. */
  async testConnection(actor: AuditActor, version: number): Promise<PaymentSettingsView & { chargesEnabled: boolean }> {
    const secretKey = await this.secretKey();
    let account;
    try {
      account = await stripeApi.retrieveAccount(secretKey);
    } catch (error) {
      if (error instanceof StripeApiError) {
        throw AppError.validation([{ field: "secretKey", message: `Stripe rejected the key: ${error.message}` }]);
      }
      throw new AppError("Stripe did not answer. Try again in a minute.", 503, ERROR_CODES.SERVICE_UNAVAILABLE);
    }
    const live = modeOf(secretKey) === "live";
    if (live && !account.charges_enabled) {
      throw AppError.validation([
        { field: "secretKey", message: "This Stripe account cannot take live charges yet. Finish activation in Stripe first." },
      ]);
    }
    const name = account.settings?.dashboard?.display_name ?? account.business_profile?.name ?? "";
    const view = await save(actor, version, "payments.connection_verified", {
      stripe_account_id: account.id,
      stripe_account_name: name.slice(0, 120),
      stripe_verified_at: new Date(),
    });
    return { ...view, chargesEnabled: account.charges_enabled };
  },

  /** Creates the store's webhook endpoint in Stripe and stores its signing secret. */
  async setupWebhook(actor: AuditActor, version: number): Promise<PaymentSettingsView> {
    const current = await paymentSettingsRepository.get();
    const secretKey = await this.secretKey();
    const url = stripeWebhookUrl();
    if (!url.startsWith("https://")) {
      throw AppError.validation([{ field: "webhook", message: `Stripe needs a public https URL; APP_URL gives ${url}.` }]);
    }
    let endpoint;
    try {
      endpoint = await stripeApi.createWebhookEndpoint(secretKey, url, STRIPE_WEBHOOK_EVENTS, randomUUID());
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new AppError(`Could not create the Stripe webhook: ${message}`, 502, ERROR_CODES.SERVICE_UNAVAILABLE);
    }
    if (!endpoint.secret) {
      throw new AppError("Stripe did not return a signing secret", 502, ERROR_CODES.SERVICE_UNAVAILABLE);
    }
    const view = await save(actor, version, "payments.webhook_created", {
      stripe_webhook_endpoint_id: endpoint.id,
      stripe_webhook_secret_enc: sealSecret(endpoint.secret),
      stripe_webhook_secret_last4: secretHint(endpoint.secret),
    });
    if (current.stripe_webhook_endpoint_id && current.stripe_webhook_endpoint_id !== endpoint.id) {
      await stripeApi.deleteWebhookEndpoint(secretKey, current.stripe_webhook_endpoint_id).catch((error: unknown) => {
        logger.warn({ err: error instanceof Error ? error.message : String(error) }, "Old Stripe webhook endpoint not deleted");
      });
    }
    return view;
  },

  async setMethods(actor: AuditActor, input: { codEnabled: boolean; cardEnabled: boolean; version: number }): Promise<PaymentSettingsView> {
    return save(actor, input.version, "payments.methods_changed", {
      cod_enabled: input.codEnabled,
      stripe_enabled: input.cardEnabled,
    });
  },
};
