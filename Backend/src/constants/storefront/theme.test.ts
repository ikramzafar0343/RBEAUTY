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

  it("keeps button text at 4.5:1 or better, normal and hovered, for every accent", () => {
    const accents = ["#1971c2", "#e8590c", "#2f9e44", "#d9480f", "#7a7a7a"];
    const steps = ["00", "1f", "3d", "5c", "76", "7f", "99", "b8", "d6", "ff"];
    for (const r of steps) {
      for (const g of steps) {
        accents.push(...steps.map((b) => `#${r}${g}${b}`));
      }
    }
    for (const accent of accents) {
      for (const bg of ["#ffffff", "#111111", "#808080"]) {
        const css = themeToCss(resolveStorefrontTheme({ accent, bg }));
        const text = cssVar(css, "--color-on-action");
        for (const name of ["--color-action", "--color-action-hover"]) {
          const ratio = contrastRatio(text, cssVar(css, name));
          assert.ok(ratio >= TEXT_CONTRAST, `${name} for ${accent} on ${bg}: ${ratio.toFixed(2)}`);
        }
        assert.notEqual(cssVar(css, "--color-action-hover"), cssVar(css, "--color-action"));
      }
    }
  });
});
