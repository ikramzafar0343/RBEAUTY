import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AppError } from "@/lib/app-error";
import { fieldErrorMessages, genericErrorMessage, knownErrorMessage } from "@/lib/errors/user-message";
import { ERROR_CODES } from "@/types/api";

describe("knownErrorMessage", () => {
  it("maps user-actionable codes to safe text", () => {
    assert.equal(
      knownErrorMessage(new AppError("Only 2 left", 409, ERROR_CODES.CONFLICT)),
      "Only 2 left",
    );
    assert.equal(
      knownErrorMessage(AppError.validation([{ field: "email", message: "Enter a valid email address." }])),
      "Enter a valid email address.",
    );
    assert.match(knownErrorMessage(AppError.rateLimited(30)) ?? "", /wait 30 seconds/);
    assert.match(
      knownErrorMessage(new AppError("x", 409, ERROR_CODES.IDEMPOTENCY_IN_PROGRESS)) ?? "",
      /already being placed/,
    );
  });

  it("tells the shopper what to do when stock or prices moved, or the order already exists", () => {
    assert.equal(knownErrorMessage(new AppError("Only 1 left.", 409, ERROR_CODES.OUT_OF_STOCK)), "Only 1 left.");
    assert.match(
      knownErrorMessage(new AppError("The total is now $12.00.", 409, ERROR_CODES.PRICE_CHANGED)) ?? "",
      /^The total is now \$12\.00\. .*place your order again/,
    );
    assert.match(
      knownErrorMessage(new AppError("x", 409, ERROR_CODES.IDEMPOTENCY_KEY_REUSED)) ?? "",
      /already went through.*refresh this page/,
    );
  });

  it("shows what Stripe answered and explains a changed order", () => {
    const stripe = new AppError("Stripe refused this: Insufficient funds.", 502, ERROR_CODES.PAYMENT_PROVIDER);
    assert.equal(knownErrorMessage(stripe), "Stripe refused this: Insufficient funds.");
    const moved = new AppError("Order cannot move from shipped to processing", 409, ERROR_CODES.INVALID_STATE_TRANSITION);
    assert.match(knownErrorMessage(moved) ?? "", /changed by someone else/);
  });

  it("hides internal and unknown failures", () => {
    assert.equal(knownErrorMessage(new AppError("db exploded at 10.0.0.3", 500, ERROR_CODES.INTERNAL)), null);
    assert.equal(knownErrorMessage(new AppError("bad json", 502, ERROR_CODES.UPSTREAM_INVALID)), null);
    assert.equal(knownErrorMessage(new AppError("sig", 401, ERROR_CODES.REPLAY)), null);
    assert.equal(knownErrorMessage(new Error("ECONNREFUSED 127.0.0.1:5000")), null);
    assert.equal(knownErrorMessage("string"), null);
  });

  it("never echoes the raw message of a non-domain error", () => {
    const message = knownErrorMessage(new AppError("SELECT * FROM account", 401, ERROR_CODES.UNAUTHENTICATED));
    assert.ok(message && !message.includes("SELECT"));
  });
});

describe("fieldErrorMessages", () => {
  it("keeps only the form's own fields, first message wins", () => {
    const error = AppError.validation([
      { field: "email", message: "first" },
      { field: "email", message: "second" },
      { field: "items.0.quantity", message: "hidden" },
    ]);
    assert.deepEqual(fieldErrorMessages(error, ["email", "phone"] as const), { email: "first" });
    assert.deepEqual(fieldErrorMessages(new Error("x"), ["email"] as const), {});
  });
});

describe("genericErrorMessage", () => {
  it("includes the reference", () => {
    assert.match(genericErrorMessage("abcd1234"), /Ref: abcd1234/);
  });
});
