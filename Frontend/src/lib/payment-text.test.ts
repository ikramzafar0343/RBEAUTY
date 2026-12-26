import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { paymentLabel, paymentSentence } from "@/lib/payment-text";

describe("payment wording", () => {
  it("names only the enabled methods", () => {
    const cardOnly = { cardEnabled: true, codEnabled: false };
    const codOnly = { cardEnabled: false, codEnabled: true };
    assert.doesNotMatch(paymentLabel(cardOnly) + paymentSentence(cardOnly), /cash/i);
    assert.doesNotMatch(paymentLabel(codOnly) + paymentSentence(codOnly), /card/i);
  });

  it("names both, or neither, when that is the setting", () => {
    assert.match(paymentSentence({ cardEnabled: true, codEnabled: true }), /card.*cash/i);
    assert.equal(paymentSentence({ cardEnabled: false, codEnabled: false }), "Payment options are shown at checkout.");
  });
});
