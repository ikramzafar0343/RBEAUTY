import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { saveAddressSchema } from "@/schemas/address";
import { promoInputSchema } from "@/schemas/promo";

const base = {
  label: "Home",
  fullName: "Dana Smith",
  phone: "301-555-0123",
  address: "1 Elm St",
  city: "Germantown",
  state: "MD",
  postalCode: "20874",
};

function check(overrides: Record<string, unknown>) {
  return saveAddressSchema.safeParse({ ...base, ...overrides });
}

describe("delivery address rules", () => {
  it("accepts names and cities as phones type them, storing plain characters", () => {
    assert.equal(check({ fullName: "Conor O\u2019Brien" }).data?.fullName, "Conor O'Brien");
    assert.equal(check({ city: "Coeur d\u2019Alene" }).data?.city, "Coeur d'Alene");
    for (const fullName of ["Smith, Jr.", "José Núñez-Pérez", "Bob Smith 3rd", "Smith & Sons (Shop)", "Bob's Cuts #2", "Fade: \"The Shop\" + Co", "Studio 54/B"]) {
      assert.equal(check({ fullName }).success, true, fullName);
    }
  });

  it("ignores invisible characters and accepts pasted phone numbers", () => {
    assert.equal(check({ city: "\u200BAustin\uFEFF" }).data?.city, "Austin");
    assert.equal(check({ postalCode: "20874\u20111234" }).data?.postalCode, "20874-1234");
    for (const phone of ["tel:+1-301-555-0123", "\u202A301\u2011555\u20130123\u202C", "(301)\u00A0555-0123"]) {
      assert.equal(check({ phone }).data?.phone, "+1 301-555-0123", phone);
    }
    assert.equal(check({ fullName: "\u200B\u200B" }).success, false);
    assert.equal(check({ fullName: "#2 + 3" }).success, false);
  });

  it("accepts short, PO box, rural and military style addresses", () => {
    for (const address of ["1 Elm", "PO Box 12", "General Delivery", "RR 2 Box 15", "PSC 3 Box 4120", "Old Mill Road", "12½ Main St #4"]) {
      assert.equal(check({ address }).success, true, address);
    }
    assert.equal(check({ address: "12345" }).success, false);
  });

  it("rejects control characters and angle brackets in every text field", () => {
    for (const field of ["fullName", "address", "address2", "city"]) {
      assert.equal(check({ [field]: "Elm <b>" }).success, false, field);
      assert.equal(check({ [field]: "Elm\u0000 St" }).success, false, field);
    }
  });

  it("accepts ZIP and ZIP+4 only", () => {
    assert.equal(check({ postalCode: " 20874 " }).data?.postalCode, "20874");
    assert.equal(check({ postalCode: "20874-1234" }).data?.postalCode, "20874-1234");
    assert.equal(check({ postalCode: "208741234" }).data?.postalCode, "20874-1234");
    for (const postalCode of ["", "2087", "208745", "K1A 0B1", "20874-12"]) {
      assert.equal(check({ postalCode }).success, false, postalCode);
    }
  });

  it("passes its own output again (the site and the API both validate)", () => {
    const once = check({ phone: "3015550123 x12", address2: "Apt 4", postalCode: "208741234" }).data;
    assert.deepEqual(saveAddressSchema.parse(once), once);
  });
});

describe("promo input", () => {
  const promo = { code: "save5", discountType: "fixed", amount: 5.5, minSubtotal: 0 };

  it("accepts cents and defaults to no limits", () => {
    const parsed = promoInputSchema.parse(promo);
    assert.equal(parsed.amount, 5.5);
    assert.deepEqual([parsed.startsOn, parsed.endsOn, parsed.maxUses, parsed.maxUsesPerCustomer], [null, null, null, null]);
  });

  it("rejects 3 decimals, over 100 percent, reversed dates and zero limits", () => {
    for (const wrong of [
      { amount: 5.555 },
      { discountType: "percentage", amount: 101 },
      { startsOn: "2026-12-31", endsOn: "2026-12-01" },
      { endsOn: "2026-02-30" },
      { maxUses: 0 },
    ]) {
      assert.equal(promoInputSchema.safeParse({ ...promo, ...wrong }).success, false, JSON.stringify(wrong));
    }
  });
});
