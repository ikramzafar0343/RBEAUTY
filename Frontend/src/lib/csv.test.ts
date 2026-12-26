import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("quotes separators, quotes and line breaks", () => {
    assert.equal(toCsv(["Name"], [['Ann "A", Lee'], ["two\nlines"]]), '\uFEFFName\r\n"Ann ""A"", Lee"\r\n"two\nlines"\r\n');
  });

  it("stops customer text from running as a spreadsheet formula", () => {
    const csv = toCsv(["Name"], [['=HYPERLINK("http://x")'], ["+1 617"], ["-2"], ["@cmd"], ["plain"]]);
    assert.deepEqual(csv.split("\r\n").slice(1, 6), [`"'=HYPERLINK(""http://x"")"`, "'+1 617", "'-2", "'@cmd", "plain"]);
  });
});
