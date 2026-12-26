/** WCAG contrast maths, used to keep buttons and small labels readable on any saved theme. */
const INK = "#111111";
const PAPER = "#ffffff";
const BLACK = "#000000";
const HOVER_SHARE = 0.18;
/** Closer than this to black or white, a darker or lighter hover shade is not visible. */
const NO_ROOM_CONTRAST = 1.6;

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

/** White or near-black, whichever reads better on `background`; pure black where neither reaches 4.5:1. */
export function readableOn(background: string): string {
  const best = contrastRatio(PAPER, background) >= contrastRatio(INK, background) ? PAPER : INK;
  return contrastRatio(best, background) >= TEXT_CONTRAST ? best : BLACK;
}

/** `share` (0–1) of `other` mixed into `color`, as #rrggbb. */
export function mix(color: string, other: string, share: number): string {
  const part = (start: number) => {
    const from = Number.parseInt(color.slice(start, start + 2), 16);
    const to = Number.parseInt(other.slice(start, start + 2), 16);
    return Math.round(from + (to - from) * share)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${part(1)}${part(3)}${part(5)}`;
}

/**
 * Hover shade of a filled button. Moving away from the text colour can only raise the contrast;
 * near-black and near-white buttons have no room there, so they move towards the text instead.
 */
export function hoverOf(background: string, text: string): string {
  const away = text === PAPER ? BLACK : PAPER;
  const towards = mix(background, text, HOVER_SHARE);
  return contrastRatio(background, away) < NO_ROOM_CONTRAST && contrastRatio(towards, text) >= TEXT_CONTRAST
    ? towards
    : mix(background, away, HOVER_SHARE);
}

/** First candidate that reaches `minimum` on `background`; otherwise whatever `readableOn` picks. */
export function firstReadable(candidates: readonly string[], background: string, minimum: number): string {
  return candidates.find((color) => contrastRatio(color, background) >= minimum) ?? readableOn(background);
}
