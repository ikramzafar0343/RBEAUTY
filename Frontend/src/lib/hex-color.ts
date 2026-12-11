export function asHexColor(value: unknown, fallback = "#d0d5d2"): string {
  const text = String(value ?? "").trim();
  return /^#[0-9A-Fa-f]{6}$/.test(text) ? text : fallback;
}

export function asHexColorOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return /^#[0-9A-Fa-f]{6}$/.test(text) ? text : null;
}

/** WCAG relative luminance of a #rrggbb colour (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) {
    return 1;
  }
  const value = Number.parseInt(match[1], 16);
  const channel = (shift: number): number => {
    const srgb = ((value >> shift) & 0xff) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

/** Readable text colour (near-black or white) for content drawn on `hex`. */
export function readableTextOn(hex: string): "#111111" | "#ffffff" {
  return relativeLuminance(hex) > 0.36 ? "#111111" : "#ffffff";
}
