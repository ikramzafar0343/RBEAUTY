import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { contactMailtoHref } from "@/features/admin/messages/mailto";

describe("contactMailtoHref", () => {
  it("encodes spaces as %20 and keeps a typed plus sign", () => {
    const href = contactMailtoHref({ name: "Ann Lee", email: "ann+shop@example.com", message: "1 + 1\nThanks & bye" });
    assert.ok(href.startsWith("mailto:ann%2Bshop@example.com?subject=Re%3A%20your%20message"));
    assert.equal(href.includes("+"), false);
    assert.ok(decodeURIComponent(href).includes("1 + 1\r\nThanks & bye"));
  });
});
