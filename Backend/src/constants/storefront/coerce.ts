import { brandName } from "@/constants/brand";
import { DEFAULT_STOREFRONT_THEME, resolveHorseCoatColor } from "@/constants/storefront/palette";
import { HERO_BACKDROP_MODES, SHOP_CATEGORY_ICONS, type HeroBackdropMode } from "@/constants/storefront/types";
import { resolvePublicAssetSrc } from "@/lib/public-assets";

/** Primitive coercions for untrusted stored storefront JSON. */
export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function asHex(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return /^#[0-9A-Fa-f]{6}$/.test(text) ? text : fallback;
}

export function asText(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : fallback;
}

/** Missing/null → fallback. Explicit empty string is kept so CMS clears persist. */
export function asStoredText(value: unknown, fallback: string): string {
  if (value === undefined || value === null) {
    return fallback;
  }
  return String(value).trim();
}

export function asBrandText(value: unknown, fallback: string): string {
  const text = asStoredText(value, fallback)
    .replace(/zermaé/gi, brandName)
    .replace(/zermae/gi, brandName)
    .replace(/saddlera/gi, brandName)
    .replace(/oak\s*&\s*rein/gi, brandName)
    .replace(/oakrein/gi, brandName)
    .replace(/musafir/gi, brandName);
  // Drop stale menswear journey copy so the barber-shop defaults win.
  if (
    /\b(menswear|coats?\s*(?:&|and)\s*blazers?|formal shirts?|trousers?|footwear|matching sets?|garments?|atelier|monograms?|every journey|wherever the day takes you|fabric,? fit)\b/i.test(
      text,
    ) &&
    fallback.length > 0
  ) {
    return fallback;
  }
  return text;
}

export function asAssetSrc(value: unknown, fallback: string): string {
  return resolvePublicAssetSrc(asStoredText(value, fallback));
}

export function asImageMap(value: unknown, fallback: Record<string, string>): Record<string, string> {
  const record = asRecord(value);
  const next = { ...fallback };
  for (const key of Object.keys(fallback)) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      continue;
    }
    next[key] = resolvePublicAssetSrc(String(record[key] ?? "").trim());
  }
  for (const key of Object.keys(next)) {
    next[key] = resolvePublicAssetSrc(next[key] ?? "");
  }
  return next;
}

export function asHexMap(value: unknown, fallback: Record<string, string>): Record<string, string> {
  const record = asRecord(value);
  const next = { ...fallback };
  for (const key of Object.keys(fallback)) {
    next[key] = asHex(record[key], fallback[key] ?? DEFAULT_STOREFRONT_THEME.blush);
  }
  return next;
}

export function asHexList(value: unknown, fallback: string[]): string[] {
  const source = Array.isArray(value) ? value : [];
  return fallback.map((item, index) => resolveHorseCoatColor(asHex(source[index], item), item));
}

export function asBool(value: unknown): boolean {
  if (value === true || value === 1) {
    return true;
  }
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  return text === "on" || text === "true" || text === "1" || text === "yes";
}

export function asPath(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  if (!text.startsWith("/") || text.startsWith("//") || /[\s<>'"`]/.test(text)) {
    return fallback;
  }
  return text.slice(0, 160);
}

export function asIcon(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return (SHOP_CATEGORY_ICONS as readonly string[]).includes(text) ? text : fallback;
}

export function asHeroBackdropMode(value: unknown, fallback: HeroBackdropMode = "color"): HeroBackdropMode {
  const text = String(value ?? "").trim().toLowerCase();
  return (HERO_BACKDROP_MODES as readonly string[]).includes(text) ? (text as HeroBackdropMode) : fallback;
}
