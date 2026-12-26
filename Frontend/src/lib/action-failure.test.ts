import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { redirect } from "next/navigation";

import { actionFailureMessage, OUTDATED_PAGE_MESSAGE } from "@/lib/action-failure";

describe("actionFailureMessage", () => {
  it("tells an outdated page from a lost connection", () => {
    assert.equal(actionFailureMessage(new UnrecognizedActionError("gone"), "offline"), OUTDATED_PAGE_MESSAGE);
    assert.equal(actionFailureMessage(new TypeError("Failed to fetch"), "offline"), "offline");
  });

  it("lets redirects through", () => {
    let thrown: unknown;
    try {
      redirect("/cart");
    } catch (error) {
      thrown = error;
    }
    assert.throws(() => actionFailureMessage(thrown, "offline"), (error) => error === thrown);
  });
});
