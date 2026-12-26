import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { adminLoginHref, listHref, safeAdminPath, withListQuery } from "@/features/admin/model/returnPath";

describe("safeAdminPath", () => {
  it("keeps admin pages with their filters", () => {
    assert.equal(safeAdminPath("/admin/orders?status=pending&page=2"), "/admin/orders?status=pending&page=2");
    assert.equal(safeAdminPath("/admin/products/abc?_rsc=1x"), "/admin/products/abc");
    assert.equal(safeAdminPath("/admin"), "/admin");
  });

  it("rejects other sites, other sections, tricks and the login page", () => {
    for (const value of [
      "https://evil.example/admin",
      "//evil.example/admin",
      "/\\evil.example",
      "/admin/../account",
      "/administrator",
      "/admin/login?next=/admin",
      "/admin\\@evil.example",
      "/admin/\nx",
      "",
      null,
    ]) {
      assert.equal(safeAdminPath(value), null, String(value));
    }
  });

  it("builds the sign-in link", () => {
    assert.equal(adminLoginHref("/admin/orders?page=2"), "/admin/login?next=%2Fadmin%2Forders%3Fpage%3D2");
    assert.equal(adminLoginHref(null), "/admin/login");
  });

  it("takes a detail page back to the same filtered list", () => {
    const href = withListQuery("/admin/orders/A-1", "status=pending&q=lopez&page=2");
    const list = new URL(href, "https://x.example").searchParams.get("list") ?? undefined;
    assert.equal(listHref("/admin/orders", list), "/admin/orders?status=pending&q=lopez&page=2");
    assert.equal(listHref("/admin/orders", undefined), "/admin/orders");
  });
});
