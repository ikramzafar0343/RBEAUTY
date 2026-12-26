import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, beforeEach, describe, it } from "node:test";

import { AppError } from "@/lib/app-error";
import { closePool, pool } from "@/server/database/pool";
import { authService } from "@/server/services/auth/auth.service";
import { countRows, resetData } from "@/tests/integration/support/fixtures";

const PASSWORD = "Correct-horse-42";

async function register() {
  const email = `c-${randomUUID().slice(0, 8)}@example.com`;
  return { email, ...(await authService.register({ name: "Test Customer", email, password: PASSWORD })) };
}

async function rejectedField(run: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError) {
      return error.fields[0]?.field;
    }
    throw error;
  }
  return undefined;
}

describe("account profile (real PostgreSQL)", () => {
  beforeEach(resetData);
  after(closePool);

  it("changes the name without a password and keeps the session", async () => {
    const { email, user, sessionToken } = await register();
    const result = await authService.updateProfile(user.id, { name: "New Name", email: email.toUpperCase() });
    assert.equal(result.user.name, "New Name");
    assert.equal(result.user.email, email);
    assert.equal(result.sessionToken, null);
    assert.ok(await authService.getUserFromSession(sessionToken));
  });

  it("refuses an email change without the right current password", async () => {
    const { email, user } = await register();
    const next = { name: "Test Customer", email: "taken-over@example.com" };
    assert.equal(await rejectedField(() => authService.updateProfile(user.id, next)), "currentPassword");
    assert.equal(await rejectedField(() => authService.updateProfile(user.id, { ...next, currentPassword: "wrong" })), "currentPassword");
    assert.equal(await countRows("SELECT COUNT(*) FROM account WHERE id = $1 AND email = $2", [user.id, email]), 1);
    assert.equal(await countRows("SELECT COUNT(*) FROM outbox"), 0);
  });

  it("changes the email with the password, tells the old address and signs out other devices", async () => {
    const { email, user, sessionToken } = await register();
    const next = `n-${randomUUID().slice(0, 8)}@example.com`;
    const result = await authService.updateProfile(user.id, { name: "Test Customer", email: next, currentPassword: PASSWORD });
    assert.equal(result.user.email, next);
    assert.equal(await authService.getUserFromSession(sessionToken), null);
    assert.equal((await authService.getUserFromSession(result.sessionToken ?? undefined))?.email, next);
    const notices = await pool.query<{ payload: { to: string } }>("SELECT payload FROM outbox WHERE topic = 'notification.email'");
    assert.deepEqual(notices.rows.map((row) => row.payload.to), [email]);
  });

  it("reports an address that belongs to someone else on the email field", async () => {
    const other = await register();
    const { user } = await register();
    const change = { name: "Test Customer", email: other.email, currentPassword: PASSWORD };
    assert.equal(await rejectedField(() => authService.updateProfile(user.id, change)), "email");
  });
});
