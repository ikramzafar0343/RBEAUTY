import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatSupportPhoneDisplay,
  SUPPORT_PHONE,
  supportPhoneE164,
  supportPhoneProblem,
  supportWhatsAppUrlFromPhone,
  toWhatsAppDigits,
} from "@/constants/site/support";
import { DEFAULT_STOREFRONT_CONTENT, resolveStorefrontContent } from "@/constants/storefront";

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

describe("shop phone setting", () => {
  it("shows and links nothing when the owner cleared the field or typed an unreadable number", () => {
    for (const phone of ["", "   ", "555-0123", "03001234567"]) {
      assert.equal(formatSupportPhoneDisplay(phone), "", phone);
      assert.equal(supportPhoneE164(phone), null, phone);
      assert.equal(supportWhatsAppUrlFromPhone(phone, "Hi"), null, phone);
    }
  });

  it("uses the default number only when nothing was ever stored", () => {
    assert.equal(formatSupportPhoneDisplay(undefined), SUPPORT_PHONE);
    assert.equal(formatSupportPhoneDisplay(null), SUPPORT_PHONE);
    assert.equal(formatSupportPhoneDisplay(DEFAULT_STOREFRONT_CONTENT.supportPhone), SUPPORT_PHONE);
    assert.equal(resolveStorefrontContent({}).supportPhone, DEFAULT_STOREFRONT_CONTENT.supportPhone);
    assert.equal(resolveStorefrontContent({ supportPhone: "" }).supportPhone, "");
  });

  it("formats and links the stored number", () => {
    assert.equal(formatSupportPhoneDisplay("(301) 555-0123"), "+1 301 555 0123");
    assert.equal(supportPhoneE164("(301) 555-0123"), "+13015550123");
    assert.equal(supportWhatsAppUrlFromPhone("+1 301 555 0123", "Hi there"), "https://wa.me/13015550123?text=Hi%20there");
    assert.equal(formatSupportPhoneDisplay("+92 300 1234567"), "+92 300 1234567");
  });

  it("tells the admin about a number that cannot be used, but accepts an empty field", () => {
    assert.equal(supportPhoneProblem(""), null);
    assert.equal(supportPhoneProblem("+1 (301) 555-0123"), null);
    assert.match(supportPhoneProblem("0300 1234567") ?? "", /country code/);
  });
});
