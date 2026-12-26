import { AppError } from "@/lib/app-error";
import { logger } from "@/lib/logger";
import { openSecret, sealSecret, secretHint } from "@/lib/secret-box";
import type { PaymentSettingsPatch, PaymentSettingsRow } from "@/server/database/repositories/payment/payment-settings.repository";

export type StripeMode = "test" | "live";

export type PaymentKeysInput = {
  readonly publishableKey?: string | undefined;
  readonly secretKey?: string | undefined;
  readonly webhookSecret?: string | undefined;
};

const PUBLISHABLE = /^pk_(test|live)_[A-Za-z0-9]{10,200}$/;
const SECRET = /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,200}$/;
const WEBHOOK = /^whsec_[A-Za-z0-9+/=]{10,200}$/;

export function modeOf(key: string): StripeMode | null {
  return /_(test)_/.test(key) ? "test" : /_(live)_/.test(key) ? "live" : null;
}

/** The saved secret key, or null when there is none or it can no longer be decrypted. */
function storedSecretKey(row: PaymentSettingsRow): string | null {
  if (!row.stripe_secret_key_enc) {
    return null;
  }
  try {
    return openSecret(row.stripe_secret_key_enc);
  } catch (error) {
    logger.error({ err: error instanceof Error ? error.message : String(error) }, "Saved Stripe secret key cannot be decrypted");
    return null;
  }
}

/** What a changed secret key resets: the webhook and the account belong to the previous key. */
function secretKeyPatch(secretKey: string): PaymentSettingsPatch {
  return {
    stripe_secret_key_enc: sealSecret(secretKey),
    stripe_secret_key_last4: secretHint(secretKey),
    stripe_verified_at: null,
    stripe_account_id: null,
    stripe_account_name: "",
    stripe_webhook_secret_enc: null,
    stripe_webhook_secret_last4: "",
    stripe_webhook_endpoint_id: null,
    stripe_enabled: false,
    // The store always needs one payment method; the notices below say that this one is on.
    cod_enabled: true,
  };
}

function changeNotices(current: PaymentSettingsRow, webhookSaved: boolean): string[] {
  const steps = webhookSaved ? "run Connect and test" : "run Connect and test and set up the webhook again";
  return [
    ...(current.stripe_enabled ? ["Card payments were switched off because the secret key changed."] : []),
    ...(current.cod_enabled ? [] : ["Cash on delivery was switched on, because the store needs one payment method."]),
    `To take cards with the new key, ${steps}, then switch cards on.`,
  ];
}

export type KeyChange = {
  readonly patch: PaymentSettingsPatch;
  readonly notices: string[];
  readonly secretChanged: boolean;
  /** The secret key in use so far; null when there is none or it can't be read. */
  readonly oldSecretKey: string | null;
};

/**
 * Validates new keys against the saved ones. Saving the same secret key again changes nothing; a
 * different one clears everything that belonged to the old key, and the notices tell the admin so.
 */
export function planKeyChange(current: PaymentSettingsRow, input: PaymentKeysInput): KeyChange {
  const fields: Array<{ field: string; message: string }> = [];
  if (input.publishableKey !== undefined && !PUBLISHABLE.test(input.publishableKey)) {
    fields.push({ field: "publishableKey", message: "Paste the publishable key (starts with pk_test_ or pk_live_)." });
  }
  if (input.secretKey !== undefined && !SECRET.test(input.secretKey)) {
    fields.push({ field: "secretKey", message: "Paste the secret key (starts with sk_test_, sk_live_ or rk_)." });
  }
  if (input.webhookSecret !== undefined && !WEBHOOK.test(input.webhookSecret)) {
    fields.push({ field: "webhookSecret", message: "Paste the webhook signing secret (starts with whsec_)." });
  }
  if (fields.length > 0) {
    throw AppError.validation(fields);
  }
  const stored = storedSecretKey(current);
  const secretKey = input.secretKey ?? stored;
  const publishableKey = input.publishableKey ?? current.stripe_publishable_key;
  if (secretKey && publishableKey && modeOf(secretKey) !== modeOf(publishableKey)) {
    const field = input.secretKey === undefined ? "publishableKey" : "secretKey";
    throw AppError.validation([{ field, message: "Use a publishable key and a secret key from the same mode (both test or both live)." }]);
  }
  const secretChanged = input.secretKey !== undefined && input.secretKey !== stored;
  const patch: PaymentSettingsPatch = secretChanged && input.secretKey ? secretKeyPatch(input.secretKey) : {};
  if (input.publishableKey !== undefined) {
    patch.stripe_publishable_key = input.publishableKey;
  }
  if (input.webhookSecret !== undefined) {
    patch.stripe_webhook_secret_enc = sealSecret(input.webhookSecret);
    patch.stripe_webhook_secret_last4 = secretHint(input.webhookSecret);
  }
  return { patch, secretChanged, oldSecretKey: stored, notices: secretChanged ? changeNotices(current, input.webhookSecret !== undefined) : [] };
}
