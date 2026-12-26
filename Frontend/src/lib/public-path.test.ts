import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toPublicPath } from "@/lib/public-path";

describe("toPublicPath", () => {
  it("gives the server-rendered (rewritten) path and the browser path the same value", () => {
    assert.equal(toPublicPath("/en/admin/orders"), "/admin/orders");
    assert.equal(toPublicPath("/admin/orders"), "/admin/orders");
    assert.equal(toPublicPath("/en"), "/");
    assert.equal(toPublicPath("/"), "/");
  });

  it("leaves paths that only start with the same letters alone", () => {
    assert.equal(toPublicPath("/enquiries"), "/enquiries");
  });
});
