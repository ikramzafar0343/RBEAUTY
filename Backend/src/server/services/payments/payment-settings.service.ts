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
import { providerError, withProviderAnswer } from "@/server/payments/provider-answer";
import { STRIPE_WEBHOOK_EVENTS, stripeApi, StripeApiError } from "@/server/payments/stripe-client";
import { modeOf, type PaymentKeysInput, planKeyChange, type StripeMode } from "@/server/services/payments/payment-keys";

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
  /** What a key change switched off or on, in words for the admin. Only on the answer to that save. */
  readonly notices?: readonly string[];
};

export type PublicPaymentConfig = {
  readonly codEnabled: boolean;
  readonly cardEnabled: boolean;
  readonly publishableKey: string | null;
};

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

/**
 * Deletes earlier endpoints for this store's URL: their events are signed with a secret the store no
 * longer has. The new endpoint already works, so a failure here is only logged.
 */
async function removeOldEndpoints(secretKey: string, input: { keep: string; url: string; previousId: string | null }): Promise<void> {
  try {
    const existing = await stripeApi.listWebhookEndpoints(secretKey);
    const old = existing.data.filter((item) => item.id !== input.keep && (item.url === input.url || item.id === input.previousId));
    for (const item of old) {
      await stripeApi.deleteWebhookEndpoint(secretKey, item.id);
    }
  } catch (error) {
    logger.warn({ err: error instanceof Error ? error.message : String(error) }, "Old Stripe webhook endpoints not deleted");
  }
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
      throw providerError("Card payments are not configured. Add the Stripe keys in Settings, Payments.", 503);
    }
    try {
      return openSecret(row.stripe_secret_key_enc);
    } catch (error) {
      logger.error({ err: error instanceof Error ? error.message : String(error) }, "Saved Stripe secret key cannot be decrypted");
      throw providerError("The saved Stripe secret key can't be read. Save it again in Settings, Payments.", 503);
    }
  },

  async webhookSecret(): Promise<string | null> {
    const row = await paymentSettingsRepository.get();
    return row.stripe_webhook_secret_enc ? openSecret(row.stripe_webhook_secret_enc) : null;
  },

  /** Saves any provided key. A different secret key needs a new test and a new webhook. */
  async saveKeys(actor: AuditActor, input: PaymentKeysInput & { version: number }): Promise<PaymentSettingsView> {
    const { patch, notices } = planKeyChange(await paymentSettingsRepository.get(), input);
    return { ...(await save(actor, input.version, "payments.keys_saved", patch)), notices };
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
      logger.warn({ err: error instanceof Error ? error.message : String(error) }, "Stripe did not answer the connection test");
      throw providerError("Stripe did not answer. Try again in a minute.", 503);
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
    const endpoint = await withProviderAnswer(() => stripeApi.createWebhookEndpoint(secretKey, url, STRIPE_WEBHOOK_EVENTS, randomUUID()));
    if (!endpoint.secret) {
      throw providerError("Stripe did not return a signing secret. Try again.");
    }
    const view = await save(actor, version, "payments.webhook_created", {
      stripe_webhook_endpoint_id: endpoint.id,
      stripe_webhook_secret_enc: sealSecret(endpoint.secret),
      stripe_webhook_secret_last4: secretHint(endpoint.secret),
    });
    await removeOldEndpoints(secretKey, { keep: endpoint.id, url, previousId: current.stripe_webhook_endpoint_id });
    return view;
  },

  async setMethods(actor: AuditActor, input: { codEnabled: boolean; cardEnabled: boolean; version: number }): Promise<PaymentSettingsView> {
    return save(actor, input.version, "payments.methods_changed", {
      cod_enabled: input.codEnabled,
      stripe_enabled: input.cardEnabled,
    });
  },
};
