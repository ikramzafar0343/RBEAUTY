import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { ERROR_CODES } from "@/types/api";

/**
 * AES-256-GCM for provider secrets saved from the admin panel (Stripe keys, AI keys).
 * Stored form: `v1.<iv b64url>.<tag b64url>.<ciphertext b64url>`. The key is SECRETS_ENCRYPTION_KEY
 * (64 hex chars); without it secrets cannot be saved or read — there is no fallback key.
 */
const VERSION = "v1";

function key(): Buffer {
  const hex = getEnv().SECRETS_ENCRYPTION_KEY;
  if (!hex) {
    throw new AppError(
      "SECRETS_ENCRYPTION_KEY is not configured on the server",
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
    );
  }
  return Buffer.from(hex, "hex");
}

export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const sealed = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), sealed.toString("base64url")].join(".");
}

export function openSecret(stored: string): string {
  const [version, iv, tag, body] = stored.split(".");
  if (version !== VERSION || !iv || !tag || !body) {
    throw new Error("Stored secret has an unknown format");
  }
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

/** Last four characters for display; never the secret itself. */
export function secretHint(plain: string): string {
  return plain.slice(-4);
}
