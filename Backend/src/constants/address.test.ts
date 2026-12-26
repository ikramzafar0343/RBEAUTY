import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatAddress, normalizeUsPhone } from "@/constants/address";
import { toWhatsAppDigits } from "@/constants/site/support";

describe("normalizeUsPhone", () => {
  it("writes every US format the same way", () => {
    for (const value of ["3015550123", "(301) 555-0123", "1-301-555-0123", "+1 301.555.0123"]) {
      assert.equal(normalizeUsPhone(value), "+1 301-555-0123", value);
    }
  });

  it("keeps an extension", () => {
    for (const value of ["301-555-0123 x12", "301-555-0123 ext. 12", "(301) 555-0123, extension 12", "301-555-0123 #12"]) {
      assert.equal(normalizeUsPhone(value), "+1 301-555-0123 ext. 12", value);
    }
  });

  it("refuses other countries, impossible and incomplete numbers", () => {
    for (const value of ["03001234567", "+92 300 1234567", "555-0123", "101-555-0123", "301-155-0123", "call 3015550123"]) {
      assert.equal(normalizeUsPhone(value), null, value);
    }
  });
});

describe("formatAddress", () => {
  it("includes apartment and state, and leaves them out on older orders", () => {
    const parts = { address: "1600 W Madison St", city: "Chicago", postalCode: "60612" };
    assert.equal(formatAddress({ ...parts, address2: "Apt 4", state: "IL" }), "1600 W Madison St, Apt 4, Chicago, IL 60612");
    assert.equal(formatAddress({ ...parts, address2: null, state: null }), "1600 W Madison St, Chicago, 60612");
  });
});

describe("WhatsApp number of a stored phone", () => {
  it("leaves the extension out", () => {
    assert.equal(toWhatsAppDigits(normalizeUsPhone("(301) 555-0123 x12") ?? ""), "13015550123");
    assert.equal(toWhatsAppDigits("+1 301-555-0123"), "13015550123");
  });
});
