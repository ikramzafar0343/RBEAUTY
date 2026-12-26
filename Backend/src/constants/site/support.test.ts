import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toWhatsAppDigits } from "@/constants/site/support";

describe("toWhatsAppDigits", () => {
  it("reads numbers without a country code as US numbers", () => {
    assert.equal(toWhatsAppDigits("3015550123"), "13015550123");
    assert.equal(toWhatsAppDigits("(301) 555-0123"), "13015550123");
    assert.equal(toWhatsAppDigits("1 301 555 0123"), "13015550123");
    assert.equal(toWhatsAppDigits("+1 (301) 555-0123"), "13015550123");
  });

  it("keeps international numbers as they are", () => {
    assert.equal(toWhatsAppDigits("+92 300 1234567"), "923001234567");
    assert.equal(toWhatsAppDigits("0092 300 1234567"), "923001234567");
    assert.equal(toWhatsAppDigits("923001234567"), "923001234567");
    assert.equal(toWhatsAppDigits("+44 20 7946 0958"), "442079460958");
  });

  it("returns null when the country is not clear", () => {
    for (const phone of ["", "555-0123", "03001234567", "0300123456", "+1 301 555", "1115550123", "+0123456789"]) {
      assert.equal(toWhatsAppDigits(phone), null, phone);
    }
  });
});
