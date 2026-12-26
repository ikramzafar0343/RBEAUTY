#!/usr/bin/env node
/**
 * Backend is the source of truth for constants and schemas the Frontend mirrors.
 * Fails (exit 1) when a mirrored file differs, so a change lands in both or neither.
 * Usage: node Backend/scripts/check-shared-drift.mjs [--fix]   (--fix copies Backend -> Frontend)
 */
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const backend = join(root, "Backend", "src");
const frontend = join(root, "Frontend", "src");

const SHARED = [
  "constants/address.ts",
  "constants/brand.ts",
  "constants/card-glow.ts",
  "constants/card-glow.test.ts",
  "constants/catalog.ts",
  "constants/commerce.ts",
  "constants/commerce.test.ts",
  "constants/cookies.ts",
  "constants/rbeauty-assets.ts",
  "constants/money.ts",
  "constants/order-status.ts",
  "constants/pricing.ts",
  "constants/promo.ts",
  "constants/roles.ts",
  "constants/site",
  "constants/storefront",
  "schemas/auth.ts",
  "schemas/common.ts",
  "schemas/content.ts",
  "schemas/address.ts",
  "schemas/order.ts",
  "schemas/promo.ts",
  "schemas/order.test.ts",
];

function expand(entry) {
  const full = join(backend, entry);
  if (!existsSync(full)) {
    return [entry];
  }
  if (!statSync(full).isDirectory()) {
    return [entry];
  }
  return readdirSync(full).flatMap((name) => expand(join(entry, name)));
}

const fix = process.argv.includes("--fix");
const drifted = [];
for (const file of SHARED.flatMap(expand)) {
  const source = join(backend, file);
  const mirror = join(frontend, file);
  const same =
    existsSync(source) && existsSync(mirror) && readFileSync(source).equals(readFileSync(mirror));
  if (same) {
    continue;
  }
  if (fix && existsSync(source)) {
    copyFileSync(source, mirror);
    console.info(`synced ${relative(root, mirror)}`);
    continue;
  }
  drifted.push(file);
}

if (drifted.length > 0) {
  console.error(`Shared files drifted from Backend/src (run with --fix to copy):\n  ${drifted.join("\n  ")}`);
  process.exit(1);
}
console.info("Shared constants and schemas are in sync.");
