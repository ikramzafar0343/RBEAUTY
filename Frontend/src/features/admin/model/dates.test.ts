import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatAdminDate, formatAdminDateTime, storeDay, storeHour } from "@/features/admin/model/dates";

describe("admin dates", () => {
  it("use the US Eastern day and hour, in summer and winter time", () => {
    // 02:30 UTC is still the evening before in New York.
    assert.equal(formatAdminDate("2026-07-04T02:30:00Z"), "3 Jul 2026");
    assert.equal(formatAdminDateTime("2026-07-04T02:30:00Z"), "3 Jul, 22:30");
    assert.equal(storeDay("2026-07-04T02:30:00Z"), "2026-07-03");
    assert.equal(storeDay("2026-01-01T04:59:00Z"), "2025-12-31");
    assert.equal(storeHour(new Date("2026-01-01T14:00:00Z")), 9);
    assert.equal(storeHour(new Date("2026-01-01T05:00:00Z")), 0);
  });
});
