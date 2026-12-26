import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { contrastRatio, TEXT_CONTRAST } from "@/constants/storefront/contrast";
import { DEFAULT_STOREFRONT_THEME } from "@/constants/storefront/palette";
import { resolveStorefrontTheme, themeToCss } from "@/constants/storefront/theme";

function cssVar(css: string, name: string): string {
  const match = new RegExp(`${name}:([^;]+);`).exec(css);
  assert.ok(match?.[1], `${name} is missing`);
  return match[1];
}

describe("themeToCss action colours", () => {
  it("does not fill primary buttons with the pale default accent", () => {
    const css = themeToCss(resolveStorefrontTheme({}));
    assert.equal(cssVar(css, "--color-action"), DEFAULT_STOREFRONT_THEME.primary.toLowerCase());
    assert.equal(cssVar(css, "--color-on-action"), "#ffffff");
    assert.equal(cssVar(css, "--color-brand-accent"), DEFAULT_STOREFRONT_THEME.accent.toLowerCase());
  });

  it("keeps a deliberate accent that is strong enough", () => {
    const css = themeToCss(resolveStorefrontTheme({ accent: "#b3261e" }));
    assert.equal(cssVar(css, "--color-action"), "#b3261e");
    assert.equal(cssVar(css, "--color-on-action"), "#ffffff");
    assert.equal(cssVar(css, "--color-accent-text"), "#b3261e");
  });

  it("keeps labels and button text readable for any saved theme", () => {
    for (const raw of [{}, { accent: "#ffe14d" }, { primary: "#eeeeee", accent: "#dddddd" }, { bg: "#111111", primary: "#ffffff" }]) {
      const theme = resolveStorefrontTheme(raw);
      const css = themeToCss(theme);
      assert.ok(contrastRatio(cssVar(css, "--color-accent-text"), theme.bg) >= TEXT_CONTRAST);
      assert.ok(contrastRatio(cssVar(css, "--color-on-action"), cssVar(css, "--color-action")) >= TEXT_CONTRAST);
    }
  });
});
