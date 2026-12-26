import { randomUUID } from "node:crypto";

import { AppError } from "@/lib/app-error";
import { type CheckoutInput, checkoutSchema } from "@/schemas/order";
import { pool } from "@/server/database/pool";
import type { AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";

/** Integration fixtures. Only ever connected to the throwaway `rbeauty_test` database. */
export function assertTestDatabase(): void {
  const name = new URL(process.env.DATABASE_URL ?? "postgres://invalid/none").pathname.slice(1);
  if (process.env.NODE_ENV !== "test" || name !== "rbeauty_test") {
    throw new Error("Integration tests must run through `npm run test:integration` against rbeauty_test");
  }
}

const TRANSACTIONAL_TABLES = [
  "support_attachment",
  "support_message",
  "support_unmatched_question",
  "support_conversation",
  "stripe_webhook_event",
  "payment_dispute",
  "payment_refund",
  "payment_attempt",
  "outbox",
  "admin_audit_log",
  "idempotency_key",
  "sales_order_item",
  "sales_order",
  "product_image",
  "product_color",
  "product_variant",
  "product",
  "promo_redemption",
  "promo_code",
];

export async function resetData(): Promise<void> {
  assertTestDatabase();
  await pool.query(`TRUNCATE ${TRANSACTIONAL_TABLES.join(", ")} RESTART IDENTITY CASCADE`);
  await pool.query(
    `UPDATE payment_settings SET cod_enabled = true, stripe_enabled = false, stripe_publishable_key = '',
       stripe_secret_key_enc = NULL, stripe_secret_key_last4 = '', stripe_webhook_secret_enc = NULL, stripe_webhook_secret_last4 = '',
       stripe_webhook_endpoint_id = NULL, stripe_account_id = NULL, stripe_verified_at = NULL WHERE id = 1`,
  );
}

/** Switches card payments on with placeholder (never called) keys so checkout accepts `online`. */
export async function enableCardPayments(): Promise<void> {
  assertTestDatabase();
  await pool.query(
    `UPDATE payment_settings SET stripe_enabled = true, stripe_publishable_key = 'pk_test_integration0000',
       stripe_secret_key_enc = 'v1.unused', stripe_webhook_secret_enc = 'v1.unused', stripe_verified_at = now() WHERE id = 1`,
  );
}

export const TEST_ACTOR: AuditActor = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "admin@example.com",
  role: "SUPER_ADMIN",
};

export async function insertProduct(options: { stock: number; price?: string; status?: string }): Promise<string> {
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const result = await pool.query<{ id: string }>(
    `INSERT INTO product (title, slug, sku, category, categories, price, stock, status, sizes)
     VALUES ($1, $2, $3, 'shirts', ARRAY['shirts'], $4, $5, $6, ARRAY['M']) RETURNING id`,
    [`Test Shirt ${suffix}`, `test-shirt-${suffix.toLowerCase()}`, `IT-${suffix}`, options.price ?? "2500.00", options.stock, options.status ?? "published"],
  );
  const id = result.rows[0]?.id;
  if (!id) {
    throw new Error("Product fixture insert returned no id");
  }
  return id;
}

export async function productStock(id: string): Promise<number> {
  const result = await pool.query<{ stock: number }>("SELECT stock FROM product WHERE id = $1", [id]);
  const row = result.rows[0];
  if (!row) {
    throw new Error(`Product ${id} missing`);
  }
  return row.stock;
}

export async function countRows(sql: string, params: unknown[] = []): Promise<number> {
  const result = await pool.query<{ count: string }>(sql, params);
  return Number(result.rows[0]?.count ?? "0");
}

export function checkoutInput(
  lines: ReadonlyArray<{ productId: string; quantity: number }>,
  email = "buyer@example.com",
  paymentMethod: "cod" | "online" = "cod",
  overrides: Record<string, unknown> = {},
): CheckoutInput {
  return checkoutSchema.parse({
    email,
    phone: "(301) 555-0123",
    fullName: "Dana O'Brien",
    address: "1600 W Madison St",
    address2: "Apt 4",
    city: "Chicago",
    state: "IL",
    postalCode: "60612",
    paymentMethod,
    items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity, size: "M" })),
    ...overrides,
  });
}

/** Outcome label used by concurrency assertions: "created", "replayed" or the AppError code. */
export async function outcomeOf(run: () => Promise<{ replayed: boolean }>): Promise<string> {
  try {
    const result = await run();
    return result.replayed ? "replayed" : "created";
  } catch (error) {
    if (error instanceof AppError) {
      return error.code;
    }
    throw error;
  }
}

export async function expectAppError(run: () => Promise<unknown>, code: string): Promise<AppError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError && error.code === code) {
      return error;
    }
    throw error;
  }
  throw new Error(`Expected AppError ${code}, but the call succeeded`);
}
