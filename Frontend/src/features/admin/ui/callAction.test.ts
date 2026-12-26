import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { redirect } from "next/navigation";

import { actionOk, type ActionResult } from "@/features/admin/model/actionResult";
import { callAction, checkListFirst, moneyOutcomeUnknown } from "@/features/admin/ui/callAction";

const offline = async (): Promise<ActionResult> => {
  throw new TypeError("Failed to fetch");
};

describe("callAction", () => {
  it("passes results through untouched", async () => {
    assert.deepEqual(await callAction(async () => actionOk(5)), { ok: true, data: 5 });
    const refused = { ok: false, error: "Slug is taken", kind: "validation" } as const;
    assert.equal(await callAction(async () => refused), refused);
  });

  it("turns a lost connection into a failure instead of an error page", async () => {
    const expected = { ok: false, kind: "unavailable", error: "No connection. What you typed is still here, try again." };
    assert.deepEqual(await callAction(offline), expected);
    assert.deepEqual(await callAction(offline, checkListFirst("the product list")), {
      ...expected,
      error: "No answer from the server. What you typed is still here. Check the product list first: it may already be saved.",
    });
  });

  it("asks for a reload when the page is older than the server", async () => {
    const result = await callAction(async (): Promise<ActionResult> => {
      throw new UnrecognizedActionError("gone");
    });
    assert.equal(!result.ok && result.error, "This page is out of date. Copy unsaved text, then reload.");
  });

  it("lets Next.js redirects through", async () => {
    await assert.rejects(
      callAction(async () => redirect("/admin/login")),
      (error: unknown) => String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT"),
    );
  });
});

describe("callAction for refunds and cancellations", () => {
  const unknown = "The outcome of this refund is not known yet. Reload the page and check the order before trying again.";

  it("says the outcome is unknown when the browser or the API got no answer", async () => {
    const expected = { ok: false, kind: "unavailable", error: unknown };
    assert.deepEqual(await callAction(offline, moneyOutcomeUnknown("refund")), expected);
    assert.deepEqual(await callAction(async () => ({ ok: false, error: "Timeout", kind: "unanswered" }), moneyOutcomeUnknown("refund")), expected);
  });

  it("keeps a definite refusal by Stripe as it is", async () => {
    const refused = { ok: false, error: "Charge already refunded", kind: "conflict" } as const;
    assert.equal(await callAction(async () => refused, moneyOutcomeUnknown("refund")), refused);
  });
});
