import type { StorefrontTheme } from "@/constants/storefront/types";

/** Brand theme defaults and the card colour palette (with legacy colour migration). */
export const DEFAULT_STOREFRONT_THEME: StorefrontTheme = {
  bg: "#FFFFFF",
  primary: "#111111",
  secondary: "#6B6B6B",
  accent: "#E8E8E8",
  mint: "#E8E8E8",
  blush: "#F5F5F5",
};

/** Soft fills for category and product cards — matte black / white / grey family. */
export const HORSE_COAT = {
  dappleGrey: "#D4D4D4",
  sorrel: "#E8E8E8",
  blueRoan: "#F5F5F5",
} as const;

export const CATEGORY_DAPPLE_GREY = HORSE_COAT.dappleGrey;
export const CATEGORY_SORREL = HORSE_COAT.sorrel;
export const PRODUCT_CARD_COATS = [HORSE_COAT.sorrel, HORSE_COAT.dappleGrey, HORSE_COAT.blueRoan];

const LEGACY_HORSE_COLORS: Record<string, string> = {
  "#d5e4cf": HORSE_COAT.dappleGrey,
  "#f0c5bf": HORSE_COAT.sorrel,
  "#daae00": HORSE_COAT.sorrel,
  "#efe4ee": HORSE_COAT.blueRoan,
  "#96976c": HORSE_COAT.dappleGrey,
  "#c8c6bc": HORSE_COAT.dappleGrey,
  "#d9b0a2": HORSE_COAT.sorrel,
  "#8f9d6e": HORSE_COAT.dappleGrey,
  "#b7c49a": HORSE_COAT.dappleGrey,
  "#959486": HORSE_COAT.dappleGrey,
  "#c15a3a": HORSE_COAT.sorrel,
  "#7a8896": HORSE_COAT.blueRoan,
  "#3a221c": DEFAULT_STOREFRONT_THEME.primary,
  "#6b2f22": DEFAULT_STOREFRONT_THEME.primary,
  "#4a2219": DEFAULT_STOREFRONT_THEME.primary,
  /* Previous maroon / beige / silver */
  "#69262b": DEFAULT_STOREFRONT_THEME.primary,
  "#f4f1eb": DEFAULT_STOREFRONT_THEME.bg,
  "#8e8a86": DEFAULT_STOREFRONT_THEME.secondary,
  "#d0d5d2": DEFAULT_STOREFRONT_THEME.accent,
  "#eceae4": DEFAULT_STOREFRONT_THEME.blush,
  /* Previous lime / sage coats */
  "#e1e53f": HORSE_COAT.sorrel,
  "#c8cc2e": HORSE_COAT.sorrel,
  "#859361": HORSE_COAT.dappleGrey,
  "#a8c5c1": HORSE_COAT.blueRoan,
};

export function categoryCardColor(index: number): string {
  return PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length]!;
}

export function resolveHorseCoatColor(value: string | null | undefined, fallback: string): string {
  const hex = String(value ?? "").trim().toLowerCase();
  if (!hex) {
    return fallback;
  }
  return LEGACY_HORSE_COLORS[hex] ?? hex;
}

export function resolveCategoryCardColor(value: string, fallback: string): string {
  return resolveHorseCoatColor(value, fallback);
}
