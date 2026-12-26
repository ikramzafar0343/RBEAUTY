/** WCAG contrast maths, used to keep buttons and small labels readable on any saved theme. */
const INK = "#111111";
const PAPER = "#ffffff";

/** Minimum contrast of a filled control against the page (WCAG 1.4.11). */
export const CONTROL_CONTRAST = 3;
/** Minimum contrast of normal-size text (WCAG 1.4.3). */
export const TEXT_CONTRAST = 4.5;

function channel(hex: string, start: number): number {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** Contrast ratio (1–21) between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Black or white, whichever reads better on `background`. */
export function readableOn(background: string): string {
  return contrastRatio(PAPER, background) >= contrastRatio(INK, background) ? PAPER : INK;
}

/** First candidate that reaches `minimum` on `background`; otherwise black or white. */
export function firstReadable(candidates: readonly string[], background: string, minimum: number): string {
  return candidates.find((color) => contrastRatio(color, background) >= minimum) ?? readableOn(background);
}
