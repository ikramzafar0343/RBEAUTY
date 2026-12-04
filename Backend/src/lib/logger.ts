import pino from "pino";

import { currentRequestId } from "@/lib/request-context";

const PII_KEYS = [
  "email",
  "customerEmail",
  "phone",
  "toPhone",
  "customerPhone",
  "whatsapp",
  "to",
  "address",
  "addressLine1",
  "addressLine2",
  "shippingAddress",
  "billingAddress",
  "customerName",
];

const SECRET_KEYS = [
  "password",
  "currentPassword",
  "passwordHash",
  "password_hash",
  "token",
  "sessionToken",
  "resetPath",
  "otp",
  "passcode",
  "challengeId",
  "authorization",
  "cookie",
  "HMAC_SIGNING_SECRET",
  "SESSION_SECRET",
  "SMTP_PASS",
  "ADMIN_PASSCODE",
  "SEED_ADMIN_PASSWORD",
];

/** Redact sensitive keys at the top level and one/two levels deep (`{ order: { phone } }`). */
function redactPaths(keys: readonly string[]): string[] {
  return keys.flatMap((key) => [key, `*.${key}`, `*.*.${key}`]);
}

function resolveLevel(): pino.LevelWithSilent {
  if (process.env.NODE_ENV === "test") {
    return "silent";
  }
  const configured = process.env.LOG_LEVEL;
  const levels: readonly string[] = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];
  return configured && levels.includes(configured) ? (configured as pino.LevelWithSilent) : "info";
}

export const logger = pino({
  level: resolveLevel(),
  base: { service: "rbeauty-api" },
  timestamp: pino.stdTimeFunctions.isoTime,
  mixin() {
    const requestId = currentRequestId();
    return requestId ? { requestId } : {};
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'req.headers["x-signature"]',
      ...redactPaths(PII_KEYS),
      ...redactPaths(SECRET_KEYS),
    ],
    censor: "[redacted]",
  },
});
