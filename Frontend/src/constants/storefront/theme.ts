import { asHex, asRecord } from "@/constants/storefront/coerce";
import { CONTROL_CONTRAST, firstReadable, readableOn, TEXT_CONTRAST } from "@/constants/storefront/contrast";
import { DEFAULT_STOREFRONT_THEME } from "@/constants/storefront/palette";
import type { StorefrontTheme } from "@/constants/storefront/types";

/** Theme normalisation and CSS variable output. */
const LEGACY_THEME_COLORS: Record<string, string> = {
  "#96976c": DEFAULT_STOREFRONT_THEME.secondary,
  "#d5e4cf": DEFAULT_STOREFRONT_THEME.mint,
  "#f0c5bf": DEFAULT_STOREFRONT_THEME.blush,
  "#f5f2ee": DEFAULT_STOREFRONT_THEME.bg,
  "#3f3734": DEFAULT_STOREFRONT_THEME.primary,
  "#c4b6a6": DEFAULT_STOREFRONT_THEME.secondary,
  "#c15a3a": DEFAULT_STOREFRONT_THEME.accent,
  "#c8c6bc": DEFAULT_STOREFRONT_THEME.mint,
  "#d9b0a2": DEFAULT_STOREFRONT_THEME.blush,
  "#3a221c": DEFAULT_STOREFRONT_THEME.primary,
  "#6b2f22": DEFAULT_STOREFRONT_THEME.primary,
  "#4a2219": DEFAULT_STOREFRONT_THEME.primary,
  "#a94a2e": DEFAULT_STOREFRONT_THEME.accent,
  /* Previous forest green / maroon → matte black */
  "#204e4a": DEFAULT_STOREFRONT_THEME.primary,
  "#69262b": DEFAULT_STOREFRONT_THEME.primary,
  "#f4f1eb": DEFAULT_STOREFRONT_THEME.bg,
  "#8e8a86": DEFAULT_STOREFRONT_THEME.secondary,
  "#d0d5d2": DEFAULT_STOREFRONT_THEME.accent,
  "#eceae4": DEFAULT_STOREFRONT_THEME.blush,
  /* Previous lime / sage / yellow-blush → greys */
  "#e1e53f": DEFAULT_STOREFRONT_THEME.accent,
  "#c8cc2e": DEFAULT_STOREFRONT_THEME.mint,
  "#f3f5c8": DEFAULT_STOREFRONT_THEME.blush,
  "#859361": DEFAULT_STOREFRONT_THEME.secondary,
};

function resolveThemeColor(value: unknown, fallback: string): string {
  const hex = asHex(value, fallback).toLowerCase();
  return LEGACY_THEME_COLORS[hex] ?? hex;
}

export function resolveStorefrontTheme(raw: unknown): StorefrontTheme {
  const record = asRecord(raw);
  return {
    bg: resolveThemeColor(record.bg, DEFAULT_STOREFRONT_THEME.bg),
    primary: resolveThemeColor(record.primary, DEFAULT_STOREFRONT_THEME.primary),
    secondary: resolveThemeColor(record.secondary, DEFAULT_STOREFRONT_THEME.secondary),
    accent: resolveThemeColor(record.accent, DEFAULT_STOREFRONT_THEME.accent),
    mint: resolveThemeColor(record.mint, DEFAULT_STOREFRONT_THEME.mint),
    blush: resolveThemeColor(record.blush, DEFAULT_STOREFRONT_THEME.blush),
  };
}

/**
 * Colours of primary actions and small labels on the page background. The saved accent is used
 * when it is strong enough; a pale accent stays decorative and the primary colour takes over.
 */
function actionCss(theme: StorefrontTheme): string {
  const action = firstReadable([theme.accent, theme.primary], theme.bg, CONTROL_CONTRAST);
  const onAction = readableOn(action);
  const accentText = firstReadable([theme.accent, theme.secondary, theme.primary], theme.bg, TEXT_CONTRAST);
  return `--color-action:${action};--color-on-action:${onAction};--color-action-hover:color-mix(in srgb,${action} 82%,${onAction});--color-accent-text:${accentText};--focus-ring:${action};`;
}

export function themeToCss(theme: StorefrontTheme): string {
  return `:root{${actionCss(theme)}--color-brand-bg:${theme.bg};--color-brand-primary:${theme.primary};--color-brand-secondary:${theme.secondary};--color-brand-accent:${theme.accent};--color-brand-mint:${theme.mint};--color-brand-blush:${theme.blush};--color-text-main:${theme.primary};--color-text-sub:color-mix(in srgb,${theme.primary} 70%,transparent);--color-text-muted:color-mix(in srgb,${theme.primary} 66%,transparent);--color-brand-border:color-mix(in srgb,${theme.primary} 12%,transparent);--vd-green:${theme.primary};--vd-green-soft:color-mix(in srgb,${theme.primary} 10%,transparent);--vd-lime:${theme.accent};--vd-lime-deep:#d4d4d4;--vd-sage:${theme.secondary};--vd-sage-deep:color-mix(in srgb,${theme.secondary} 82%,#000);--vd-cream:${theme.bg};--vd-body:#666666;--vd-buckskin:${theme.secondary};--vd-ribbon:${theme.primary};--vd-ribbon-deep:color-mix(in srgb,${theme.primary} 82%,#000);--vd-ribbon-text:#ffffff;--vd-sorrel:${theme.accent};--vd-dapple:${theme.secondary};--vd-footer:#111111;--home-ink:${theme.primary};--home-accent:${theme.accent};--home-warm:${theme.bg};--home-mint:${theme.mint};--home-blush:${theme.blush};--home-sage:${theme.secondary};--home-lime-deep:#d4d4d4;--home-sage-deep:color-mix(in srgb,${theme.secondary} 82%,#000);}`;
}
