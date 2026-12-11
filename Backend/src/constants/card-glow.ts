/**
 * Glow behind the product photo on category tiles and product cards (feature F6).
 *
 * Resolution order: product override → category override → store-wide default.
 * `default` defers to the next level, `custom` uses its own colour, `off` hides the glow.
 */
export const GLOW_MODES = ["default", "custom", "off"] as const;
export type GlowMode = (typeof GLOW_MODES)[number];

export const GLOW_STRENGTHS = ["subtle", "medium", "strong"] as const;
export type GlowStrength = (typeof GLOW_STRENGTHS)[number];

export const GLOW_SIZES = ["small", "medium", "large"] as const;
export type GlowSize = (typeof GLOW_SIZES)[number];

/** Store-wide card glow settings (storefront content `cardGlow`). */
export type StoreCardGlow = {
  readonly enabled: boolean;
  readonly color: string;
  readonly strength: GlowStrength;
  readonly size: GlowSize;
  /** Soft contact shadow under the product photo. */
  readonly shadow: boolean;
};

/** Matches the look cards had before the setting existed (dark #111111 glow, medium). */
export const DEFAULT_STORE_CARD_GLOW: StoreCardGlow = {
  enabled: true,
  color: "#111111",
  strength: "medium",
  size: "medium",
  shadow: true,
};

export type GlowOverride = {
  readonly glowMode: GlowMode;
  readonly glowColor: string | null;
};

export type ResolvedCardGlow = {
  readonly color: string;
  readonly strength: GlowStrength;
  readonly size: GlowSize;
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function isGlowMode(value: unknown): value is GlowMode {
  return typeof value === "string" && (GLOW_MODES as readonly string[]).includes(value);
}

/** Normalises a stored/posted override; a `custom` override without a valid colour falls back to `default`. */
export function asGlowOverride(mode: unknown, color: unknown): GlowOverride {
  const glowColor = typeof color === "string" && HEX.test(color.trim()) ? color.trim() : null;
  const glowMode = isGlowMode(mode) ? mode : "default";
  if (glowMode === "custom" && !glowColor) {
    return { glowMode: "default", glowColor: null };
  }
  return { glowMode, glowColor };
}

export function asStoreCardGlow(value: unknown): StoreCardGlow {
  const record = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const color = typeof record.color === "string" && HEX.test(record.color.trim()) ? record.color.trim() : DEFAULT_STORE_CARD_GLOW.color;
  const strength = (GLOW_STRENGTHS as readonly unknown[]).includes(record.strength)
    ? (record.strength as GlowStrength)
    : DEFAULT_STORE_CARD_GLOW.strength;
  const size = (GLOW_SIZES as readonly unknown[]).includes(record.size) ? (record.size as GlowSize) : DEFAULT_STORE_CARD_GLOW.size;
  return {
    enabled: typeof record.enabled === "boolean" ? record.enabled : DEFAULT_STORE_CARD_GLOW.enabled,
    color,
    strength,
    size,
    shadow: typeof record.shadow === "boolean" ? record.shadow : DEFAULT_STORE_CARD_GLOW.shadow,
  };
}

/** Returns the glow to draw, or null when it is switched off at the deciding level. */
export function resolveCardGlow(
  store: StoreCardGlow,
  ...overrides: ReadonlyArray<GlowOverride | null | undefined>
): ResolvedCardGlow | null {
  for (const override of overrides) {
    if (!override || override.glowMode === "default") {
      continue;
    }
    if (override.glowMode === "off") {
      return null;
    }
    if (override.glowColor) {
      return { color: override.glowColor, strength: store.strength, size: store.size };
    }
  }
  return store.enabled ? { color: store.color, strength: store.strength, size: store.size } : null;
}

const STRENGTH_VARS: Record<GlowStrength, { core: string; mid: string }> = {
  subtle: { core: "34%", mid: "20%" },
  medium: { core: "52%", mid: "34%" },
  strong: { core: "70%", mid: "48%" },
};

const SIZE_SCALE: Record<GlowSize, string> = { small: "0.78", medium: "1", large: "1.2" };

/** `:root` custom properties for the store-wide card glow (validated values only). */
export function storeCardGlowCss(store: StoreCardGlow): string {
  const strength = STRENGTH_VARS[store.strength];
  return (
    `:root{--card-glow-color:${store.color};--card-glow-core:${strength.core};--card-glow-mid:${strength.mid};` +
    `--card-glow-scale:${SIZE_SCALE[store.size]};` +
    `--card-glow-display:${store.enabled ? "block" : "none"};--card-shadow-display:${store.shadow ? "block" : "none"};}`
  );
}

/** Inline custom properties for one card's override; undefined when it follows the store default. */
export function glowOverrideVars(override: GlowOverride | null | undefined): Record<string, string> | undefined {
  if (!override || override.glowMode === "default") {
    return undefined;
  }
  if (override.glowMode === "off") {
    return { "--card-glow-display": "none" };
  }
  return override.glowColor ? { "--card-glow-color": override.glowColor, "--card-glow-display": "block" } : undefined;
}
