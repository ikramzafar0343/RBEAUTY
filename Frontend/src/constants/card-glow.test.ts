import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  asGlowOverride,
  asStoreCardGlow,
  DEFAULT_STORE_CARD_GLOW,
  glowOverrideVars,
  resolveCardGlow,
  storeCardGlowCss,
} from "@/constants/card-glow";

describe("card glow (F6)", () => {
  const store = DEFAULT_STORE_CARD_GLOW;

  it("uses the store default when nothing overrides it", () => {
    assert.deepEqual(resolveCardGlow(store, null, { glowMode: "default", glowColor: null }), {
      color: "#111111",
      strength: "medium",
      size: "medium",
    });
  });

  it("lets the product override beat the category override", () => {
    const product = { glowMode: "custom" as const, glowColor: "#ff0000" };
    const category = { glowMode: "off" as const, glowColor: null };
    assert.equal(resolveCardGlow(store, product, category)?.color, "#ff0000");
    assert.equal(resolveCardGlow(store, { glowMode: "default", glowColor: null }, category), null);
  });

  it("hides the glow when the store default is off and nothing overrides it", () => {
    assert.equal(resolveCardGlow({ ...store, enabled: false }), null);
    assert.equal(resolveCardGlow({ ...store, enabled: false }, { glowMode: "custom", glowColor: "#00ff00" })?.color, "#00ff00");
  });

  it("normalises stored values", () => {
    assert.deepEqual(asGlowOverride("custom", "nope"), { glowMode: "default", glowColor: null });
    assert.deepEqual(asGlowOverride("weird", "#aabbcc"), { glowMode: "default", glowColor: "#aabbcc" });
    assert.deepEqual(asStoreCardGlow({ color: "#123456", strength: "loud" }), { ...store, color: "#123456" });
  });
});

describe("card glow CSS variables", () => {
  it("emits store variables and per-card overrides", () => {
    assert.match(storeCardGlowCss(DEFAULT_STORE_CARD_GLOW), /--card-glow-color:#111111;.*--card-glow-display:block/);
    assert.match(storeCardGlowCss({ ...DEFAULT_STORE_CARD_GLOW, enabled: false }), /--card-glow-display:none/);
    assert.equal(glowOverrideVars({ glowMode: "default", glowColor: null }), undefined);
    assert.deepEqual(glowOverrideVars({ glowMode: "off", glowColor: null }), { "--card-glow-display": "none" });
    assert.deepEqual(glowOverrideVars({ glowMode: "custom", glowColor: "#ff0000" }), {
      "--card-glow-color": "#ff0000",
      "--card-glow-display": "block",
    });
  });
});
