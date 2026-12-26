/**
 * Real-PostgreSQL integration tests (rules §25). Recreates the `rbeauty_test` database, applies
 * every migration with the production runner, then runs src/tests/integration/*.test.ts.
 *
 * Database: TEST_DATABASE_URL, or DATABASE_URL (env or Backend/.env) with the database name
 * replaced by `rbeauty_test`. The role needs CREATEDB. Any failure — including an unreachable
 * database — exits non-zero; nothing is skipped.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEST_DATABASE = "rbeauty_test";

function readDotEnv() {
  try {
    const out = {};
    for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (match) {
        out[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
      }
    }
    return out;
  } catch {
    return {};
  }
}

const dotEnv = readDotEnv();
const baseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? dotEnv.DATABASE_URL;
if (!baseUrl) {
  console.error("Set TEST_DATABASE_URL (or DATABASE_URL) to a PostgreSQL server the tests may use.");
  process.exit(1);
}
const testUrl = new URL(baseUrl);
testUrl.pathname = `/${TEST_DATABASE}`;
const adminUrl = new URL(baseUrl);
adminUrl.pathname = "/postgres";

const admin = new pg.Client({ connectionString: adminUrl.toString(), connectionTimeoutMillis: 5_000 });
try {
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${TEST_DATABASE}`);
} catch (error) {
  console.error(`Cannot prepare ${TEST_DATABASE}: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
} finally {
  await admin.end().catch(() => undefined);
}

/** Test-only fixture values; real deployments never read these. */
const env = {
  ...process.env,
  NODE_ENV: "test",
  LOG_LEVEL: process.env.LOG_LEVEL ?? "warn",
  APP_URL: "https://shop.example.com",
  API_HOST: "127.0.0.1",
  API_PORT: "5999",
  API_PREFIX: "/api/v1",
  DATABASE_URL: testUrl.toString(),
  DATABASE_MIGRATE_URL: testUrl.toString(),
  MIGRATE_ON_BOOT: "false",
  PG_POOL_MAX: "10",
  PG_CONNECTION_TIMEOUT_MS: "5000",
  PG_STATEMENT_TIMEOUT_MS: "5000",
  PG_LOCK_TIMEOUT_MS: "3000",
  HMAC_SIGNING_SECRET: "integration-test-hmac-secret-0123456789abcdef",
  SESSION_SECRET: "integration-test-session-secret-0123456789abcdef",
  SECRETS_ENCRYPTION_KEY: "0123456789abcdef".repeat(4),
  SESSION_TTL_SECONDS: "3600",
  NONCE_TTL_SECONDS: "600",
  HMAC_TIMESTAMP_WINDOW_SECONDS: "300",
  RATE_LIMIT_CAPACITY: "100",
  RATE_LIMIT_REFILL_PER_SECOND: "1",
  CORS_ORIGIN: "http://localhost:3000",
  SUPPORT_EMAIL: "support@example.com",
  EMAIL_FROM: "Test <noreply@example.com>",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  ULTRAMSG_INSTANCE_ID: "",
  ULTRAMSG_TOKEN: "",
  WHATSAPP_ACCESS_TOKEN: "",
  WHATSAPP_PHONE_NUMBER_ID: "",
  UPLOAD_MAX_FILE_SIZE: "1048576",
  UPLOAD_DIR: path.join(root, ".integration-uploads"),
  STORAGE_PROVIDER: "local",
  ADMIN_PASSCODE: "7391",
};

// Run tsx's CLI with this Node: node_modules/.bin/tsx is a shell shim that spawnSync cannot
// start on Windows (it failed silently there).
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
function run(args) {
  const result = spawnSync(process.execPath, [tsxCli, ...args], { cwd: root, env, stdio: "inherit" });
  if (result.error) {
    console.error(`Could not start tsx: ${result.error.message}`);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run(["src/server/database/migrate.ts"]);

const testDir = path.join(root, "src", "tests", "integration");
const files = readdirSync(testDir)
  .filter((name) => name.endsWith(".test.ts"))
  .sort()
  .map((name) => path.join("src", "tests", "integration", name));
run(["--test", "--test-concurrency=1", ...files]);
