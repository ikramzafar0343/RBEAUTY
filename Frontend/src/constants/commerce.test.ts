import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateOrderTotals,
  calculateOrderTotalsMinor,
  calculateShippingFee,
  calculateTaxAmount,
  DEFAULT_COMMERCE_SETTINGS,
  resolveCommerceSettings,
} from "@/constants/commerce";
import { decimalToMinor, majorToMinor, minorToDecimal, minorToMajor, percentOfMinor, roundMinor } from "@/constants/money";
import { effectivePriceMinor } from "@/constants/pricing";
import { calculatePromoDiscountMinor } from "@/constants/promo";

describe("commerce totals", () => {
  it("applies standard shipping below free threshold", () => {
    const fee = calculateShippingFee(DEFAULT_COMMERCE_SETTINGS.freeShippingThreshold - 1, DEFAULT_COMMERCE_SETTINGS);
    assert.equal(fee, DEFAULT_COMMERCE_SETTINGS.standardShippingFee);
  });

  it("waives shipping at or above free threshold when enabled", () => {
    const threshold = DEFAULT_COMMERCE_SETTINGS.freeShippingThreshold;
    assert.equal(calculateShippingFee(threshold, DEFAULT_COMMERCE_SETTINGS), 0);
    assert.equal(calculateShippingFee(threshold + 1, DEFAULT_COMMERCE_SETTINGS), 0);
  });

  it("computes tax when enabled", () => {
    const settings = { ...DEFAULT_COMMERCE_SETTINGS, taxEnabled: true, taxRate: 5 };
    assert.equal(calculateTaxAmount(10_000, settings), 500);
  });

  it("returns zero tax when disabled", () => {
    const settings = { ...DEFAULT_COMMERCE_SETTINGS, taxEnabled: false, taxRate: 17 };
    assert.equal(calculateTaxAmount(10_000, settings), 0);
  });

  it("sums discount, shipping, and tax into total", () => {
    const settings = {
      ...DEFAULT_COMMERCE_SETTINGS,
      freeShippingEnabled: false,
      standardShippingFee: 250,
      taxEnabled: true,
      taxRate: 10,
    };
    const totals = calculateOrderTotals(2_000, settings, 200);
    assert.equal(totals.subtotal, 2_000);
    assert.equal(totals.discount, 200);
    assert.equal(totals.shippingFee, 250);
    assert.equal(totals.taxAmount, 180);
    assert.equal(totals.total, 2_000 - 200 + 250 + 180);
  });
});

describe("saved commerce settings", () => {
  it("keeps saved values, whatever they are", () => {
    const saved = { currency: "USD", standardShippingFee: 15, freeShippingThreshold: 150, freeShippingEnabled: true, taxEnabled: true, taxRate: 6, taxLabel: "Sales Tax" };
    assert.deepEqual(resolveCommerceSettings(saved), saved);
    assert.equal(resolveCommerceSettings({ standardShippingFee: 0 }).standardShippingFee, 0);
    assert.deepEqual(resolveCommerceSettings({}), { ...DEFAULT_COMMERCE_SETTINGS });
  });
});

describe("minor-unit money", () => {
  it("parses numeric(12,2) strings exactly", () => {
    assert.equal(decimalToMinor("1499.50"), 149_950);
    assert.equal(decimalToMinor("0.1"), 10);
    assert.equal(decimalToMinor("7"), 700);
    assert.equal(minorToDecimal(149_950), "1499.50");
    assert.equal(minorToDecimal(5), "0.05");
    assert.throws(() => decimalToMinor("1.005"));
    assert.throws(() => decimalToMinor("-1"));
  });

  it("does not accumulate float error (0.1 + 0.2)", () => {
    assert.equal(minorToMajor(majorToMinor(0.1) + majorToMinor(0.2)), 0.3);
  });

  it("rounds half-up to the currency precision", () => {
    assert.equal(roundMinor(123_450, 0), 123_500);
    assert.equal(roundMinor(123_449, 0), 123_400);
    assert.equal(roundMinor(123_449, 2), 123_449);
    assert.equal(percentOfMinor(1_000, 17.5, 2), 175);
    assert.equal(percentOfMinor(99_900, 17, 0), 17_000);
  });

  it("keeps total = subtotal - discount + shipping + tax for PKR and USD", () => {
    for (const currency of ["PKR", "USD"]) {
      const settings = {
        ...DEFAULT_COMMERCE_SETTINGS,
        currency,
        standardShippingFee: 250,
        freeShippingThreshold: 999_999,
        taxEnabled: true,
        taxRate: 17.5,
      };
      const totals = calculateOrderTotalsMinor(333_333, settings, 12_345);
      assert.equal(totals.total, totals.subtotal - totals.discount + totals.shippingFee + totals.taxAmount);
      assert.ok(Number.isSafeInteger(totals.taxAmount));
    }
    const pkr = calculateOrderTotalsMinor(100_050, {
      ...DEFAULT_COMMERCE_SETTINGS,
      currency: "PKR",
      taxEnabled: true,
      taxRate: 10,
    });
    assert.equal(pkr.taxAmount % 100, 0, "PKR tax is whole rupees");
  });

  it("prices percentage discounts in integer minor units", () => {
    assert.equal(effectivePriceMinor(149_900, 1_000, "percentage", 0), 134_900);
    assert.equal(effectivePriceMinor(149_900, 25_000, "fixed", 0), 124_900);
    assert.equal(calculatePromoDiscountMinor(10_000, { kind: "fixed", amountMinor: 50_000 }, 0), 10_000);
    assert.equal(calculatePromoDiscountMinor(10_050, { kind: "percentage", percent: 10 }, 0), 1_000);
  });
});
