/**
 * Child process for the cross-process idempotency test: fires `count` concurrent checkouts with
 * one key and prints the outcome labels as JSON on stdout.
 * Usage: tsx checkout-burst.ts <idempotencyKey> <productId> <quantity> <count>
 */
import { closePool } from "@/server/database/pool";
import { checkout } from "@/server/services/orders/checkout.service";
import { assertTestDatabase, checkoutInput, outcomeOf } from "@/tests/integration/support/fixtures";

async function main(): Promise<void> {
  assertTestDatabase();
  const [key, productId, quantity, count] = process.argv.slice(2);
  if (!key || !productId || !quantity || !count) {
    throw new Error("Usage: checkout-burst <key> <productId> <quantity> <count>");
  }
  const input = checkoutInput([{ productId, quantity: Number(quantity) }]);
  const outcomes = await Promise.all(
    Array.from({ length: Number(count) }, () => outcomeOf(() => checkout(input, null, key))),
  );
  process.stdout.write(`${JSON.stringify(outcomes)}\n`);
}

// A closePool() failure surfaces as an unhandled rejection (non-zero exit), not silently.
void main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
    process.exitCode = 1;
  })
  .then(() => closePool());
