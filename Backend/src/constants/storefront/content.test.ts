import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveStorefrontContent } from "@/constants/storefront/content";
import { DEFAULT_STOREFRONT_CONTENT } from "@/constants/storefront/defaults";

describe("resolveStorefrontContent keeps what the owner wrote", () => {
  it("does not swap text for a default because of the words in it", () => {
    const features = [
      { title: "Fast dispatch", description: "Delivery across the United States and Canada.", icon: "shield" },
      { title: "Capes", description: "Garments and footwear stay clean, trousers too.", icon: "leather" },
    ];
    const faqItems = [{ id: "q1", question: "Do you sell footwear?", answer: "Only barber tools, no menswear." }];
    const content = resolveStorefrontContent({
      features,
      faqItems,
      aboutCopy: "We started in an atelier.",
      navLinks: [
        { id: "navShop", label: "Shop", path: "/collections/all" },
        { id: "navPairs", label: "Shear pairs", path: "/collections/barber-kits" },
        { id: "navTack", label: "Tack cloths", path: "/collections/tools-accessories" },
      ],
      riderGallery: { title: "Seen in the", titleMark: "shop", lead: "Trail of fades", items: [{ label: "Horse shoe fade" }] },
      megaMenus: { navShop: { headline: "Discipline at the chair", cards: [{ id: "mega-shop-new", label: "Just in" }] } },
    });
    assert.deepEqual(content.features, features);
    assert.deepEqual(content.faqItems, faqItems);
    assert.equal(content.aboutCopy, "We started in an atelier.");
    assert.deepEqual(content.navLinks.map((link) => link.label), ["Shop", "Shear pairs", "Tack cloths"]);
    assert.equal(content.riderGallery.title, "Seen in the");
    assert.equal(content.riderGallery.items[0]?.label, "Horse shoe fade");
    assert.equal(content.megaMenus.navShop.headline, "Discipline at the chair");
  });
});

describe("default storefront copy", () => {
  const text = JSON.stringify(DEFAULT_STOREFRONT_CONTENT);

  it("targets the United States and promises no fixed payment method", () => {
    assert.doesNotMatch(text, /pakistan|lahore|cash on delivery|working days/i);
    assert.match(text, /United States/);
  });

  it("has no invented postal address", () => {
    assert.equal(DEFAULT_STOREFRONT_CONTENT.supportAddress, "");
  });
});
