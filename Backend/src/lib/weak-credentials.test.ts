import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isWeakAdminPasscode, isWeakAdminPassword, isWeakSecretValue } from "@/lib/weak-credentials";

describe("weak credential detection (audit #4)", () => {
  it("refuses published and trivial passcodes", () => {
    for (const value of ["0343", "1234", "7777", "3456", "9876"]) {
      assert.equal(isWeakAdminPasscode(value), true, value);
    }
    assert.equal(isWeakAdminPasscode("8051"), false);
  });

  it("refuses published, short or single-class passwords", () => {
    for (const value of ["Musafir@0343", "ChangeMeAdmin123!", "short1A!", "alllowercaseletters"]) {
      assert.equal(isWeakAdminPassword(value), true, value);
    }
    assert.equal(isWeakAdminPassword("Vq7!rTz2-mKp9"), false);
  });

  it("flags placeholder secrets", () => {
    assert.equal(isWeakSecretValue("replace-with-64-hex-chars"), true);
    assert.equal(isWeakSecretValue("4f0c9a1e7b2d"), false);
  });
});
