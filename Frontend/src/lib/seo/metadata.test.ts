import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pageMetadata, withoutBrandSuffix } from "@/lib/seo/metadata";

describe("page metadata", () => {
  it("strips a duplicated brand suffix (template adds it)", () => {
    assert.equal(withoutBrandSuffix("Coats | RBEAUTY"), "Coats");
    assert.equal(withoutBrandSuffix("Coats · RBEAUTY"), "Coats");
    assert.equal(withoutBrandSuffix("RBEAUTY"), "RBEAUTY");
  });

  it("sets canonical, hreflang and robots", () => {
    const metadata = pageMetadata({ title: "Cart", description: "d", path: "/cart", index: false });
    assert.equal(metadata.alternates?.canonical, "/cart");
    assert.deepEqual(metadata.alternates?.languages, { en: "/cart", "x-default": "/cart" });
    assert.deepEqual(metadata.robots, { index: false, follow: true });
  });
});
