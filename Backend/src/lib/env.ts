import { z } from "zod";

import { isWeakAdminPasscode, isWeakSecretValue } from "@/lib/weak-credentials";

const booleanFromString = z.preprocess((value) => {
  if (value === "true" || value === "1") {
    return true;
  }
  if (value === "false" || value === "0" || value === "" || value === undefined) {
    return false;
  }
  return value;
}, z.boolean());

const optionalBoolean = z.preprocess((value) => (value === "" ? undefined : value), booleanFromString.optional());
const optionalString = z.preprocess((value) => (value === "" ? undefined : value), z.string().optional());
const positiveInt = z.coerce.number().int().positive();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    APP_URL: z.string().url(),
    API_HOST: z.string().min(1),
    API_PORT: z.coerce.number().int().min(1).max(65535),
    API_PREFIX: z.string().min(1),
    DATABASE_URL: z.string().min(1),
    DATABASE_MIGRATE_URL: z.string().min(1),
    /** Apply pending migrations when the API boots. Defaults to on only in development. */
    MIGRATE_ON_BOOT: optionalBoolean,
    PG_POOL_MAX: positiveInt.max(100),
    PG_IDLE_TIMEOUT_MS: positiveInt.default(10_000),
    /** Max wait to acquire a pooled connection (rules §16/§24: keep it short). */
    PG_CONNECTION_TIMEOUT_MS: positiveInt.default(1_000),
    PG_STATEMENT_TIMEOUT_MS: positiveInt.default(2_000),
    PG_LOCK_TIMEOUT_MS: positiveInt.default(1_000),
    PG_IDLE_IN_TRANSACTION_TIMEOUT_MS: positiveInt.default(5_000),
    /** disable | require (TLS with certificate verification against PG_SSL_CA_FILE or system CAs). */
    PG_SSL: z.enum(["disable", "require"]).default("disable"),
    PG_SSL_CA_FILE: optionalString,
    HMAC_SIGNING_SECRET: z.string().min(32),
    SESSION_SECRET: z.string().min(32),
    SESSION_TTL_SECONDS: positiveInt,
    NONCE_TTL_SECONDS: positiveInt,
    HMAC_TIMESTAMP_WINDOW_SECONDS: positiveInt,
    /** Per-IP burst for signed BFF traffic (token bucket capacity). */
    RATE_LIMIT_CAPACITY: positiveInt,
    RATE_LIMIT_REFILL_PER_SECOND: z.coerce.number().positive(),
    /**
     * Multiplies every per-route quota (burst and rate). Defaults to 10 in development (one
     * shared 127.0.0.1 for the whole team) and 1 elsewhere; production should leave it unset.
     */
    RATE_LIMIT_SCALE: z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().positive().max(100).optional()),
    CORS_ORIGIN: z.string().min(1),
    SUPPORT_EMAIL: z.string().email(),
    EMAIL_FROM: z.string().min(1),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().optional(),
    SMTP_SECURE: booleanFromString.optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    /** ultramsg | meta | auto (default) */
    WHATSAPP_PROVIDER: z.enum(["ultramsg", "meta", "auto"]).optional(),
    ULTRAMSG_INSTANCE_ID: z.string().optional(),
    ULTRAMSG_TOKEN: z.string().optional(),
    WHATSAPP_ACCESS_TOKEN: z.string().optional(),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
    WHATSAPP_API_VERSION: z.string().optional(),
    /** Per-file admin upload cap; at most 40 MiB (the route body ceiling, see upload-limits.ts). */
    UPLOAD_MAX_FILE_SIZE: positiveInt.max(40 * 1024 * 1024),
    UPLOAD_DIR: z.string().min(1),
    /** Private chat attachments (never under a public directory). */
    SUPPORT_FILES_DIR: z.string().min(1).default("./support-files"),
    /** Decoded-image ceiling for every sharp pipeline (decompression-bomb guard). */
    IMAGE_MAX_PIXELS: positiveInt.max(100_000_000).default(40_000_000),
    IMAGE_MAX_DIMENSION: positiveInt.max(20_000).default(8_192),
    /** Bearer token for GET /metrics. Without it, /metrics only answers loopback/private peers. */
    METRICS_TOKEN: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(32).optional()),
    SHUTDOWN_TIMEOUT_MS: positiveInt.default(15_000),
    /** Only read by `npm run seed`; never by the running API in production. */
    SEED_ADMIN_EMAIL: z.preprocess((value) => (value === "" ? undefined : value), z.string().email().optional()),
    SEED_ADMIN_PASSWORD: optionalString,
    SEED_ADMIN_NAME: optionalString,
    ADMIN_PASSCODE: z.string().regex(/^\d{4}$/, "ADMIN_PASSCODE must be a 4-digit code"),
    /** 32-byte hex key (AES-256-GCM) for provider secrets saved in admin (Stripe, AI). */
    SECRETS_ENCRYPTION_KEY: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().regex(/^[0-9a-fA-F]{64}$/, "SECRETS_ENCRYPTION_KEY must be 64 hex characters (openssl rand -hex 32)").optional(),
    ),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") {
      return;
    }
    if (isWeakAdminPasscode(env.ADMIN_PASSCODE)) {
      ctx.addIssue({
        code: "custom",
        path: ["ADMIN_PASSCODE"],
        message: "is a known default/weak passcode; rotate it before running in production",
      });
    }
    if (!env.SECRETS_ENCRYPTION_KEY) {
      ctx.addIssue({ code: "custom", path: ["SECRETS_ENCRYPTION_KEY"], message: "is required in production" });
    }
    for (const key of ["HMAC_SIGNING_SECRET", "SESSION_SECRET"] as const) {
      if (isWeakSecretValue(env[key])) {
        ctx.addIssue({ code: "custom", path: [key], message: "still holds the example placeholder" });
      }
    }
    if (env.PG_LOCK_TIMEOUT_MS >= env.PG_STATEMENT_TIMEOUT_MS) {
      ctx.addIssue({
        code: "custom",
        path: ["PG_LOCK_TIMEOUT_MS"],
        message: "must be lower than PG_STATEMENT_TIMEOUT_MS",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) {
    return cached;
  }
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  cached = parsed.data;
  return cached;
}

/** Whether the API process applies migrations at boot (development only unless set explicitly). */
export function migrateOnBoot(env: Env = getEnv()): boolean {
  return env.MIGRATE_ON_BOOT ?? env.NODE_ENV === "development";
}

export function corsOrigins(): string[] {
  const env = getEnv();
  return [...new Set([...env.CORS_ORIGIN.split(",").map((item) => item.trim().replace(/\/$/, "")), env.APP_URL.replace(/\/$/, "")])].filter(
    Boolean,
  );
}
