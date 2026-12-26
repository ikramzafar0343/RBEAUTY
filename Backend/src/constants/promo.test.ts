import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { promoToday, promoWindowState } from "@/constants/promo";

describe("promo dates", () => {
  it("uses the US Eastern calendar day, not the server's", () => {
    assert.equal(promoToday(new Date("2026-12-31T23:30:00-05:00")), "2026-12-31");
    assert.equal(promoToday(new Date("2027-01-01T05:00:00Z")), "2027-01-01");
  });

  it("includes the first and the last day", () => {
    const window = { startsOn: "2026-12-10", endsOn: "2026-12-31" };
    assert.equal(promoWindowState(window, "2026-12-09"), "scheduled");
    assert.equal(promoWindowState(window, "2026-12-10"), "running");
    assert.equal(promoWindowState(window, "2026-12-31"), "running");
    assert.equal(promoWindowState(window, "2027-01-01"), "ended");
    assert.equal(promoWindowState({ startsOn: null, endsOn: null }, "2027-01-01"), "running");
  });
});
