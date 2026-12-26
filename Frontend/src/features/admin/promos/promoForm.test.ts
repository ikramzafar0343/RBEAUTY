import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toPromoForm, toPromoInput } from "@/features/admin/promos/promoForm";
import { promoInputSchema } from "@/schemas/promo";

describe("promo form", () => {
  it("opens an existing code for editing without changing it", () => {
    const row = {
      id: "1", code: "SAVE", discount_type: "fixed", amount: "5.50", min_subtotal: "0.00", active: true,
      starts_on: "2026-12-10", ends_on: null, max_uses: 100, max_uses_per_customer: null, used_count: 3, version: 1,
    };
    assert.deepEqual(promoInputSchema.parse(toPromoInput(toPromoForm(row))), {
      code: "SAVE", discountType: "fixed", amount: 5.5, minSubtotal: 0,
      startsOn: "2026-12-10", endsOn: null, maxUses: 100, maxUsesPerCustomer: null,
    });
  });
});
