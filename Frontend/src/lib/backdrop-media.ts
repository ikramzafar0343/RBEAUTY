/** Phone-width breakpoint shared with motion / stacked-alpha hero helpers. */
export const BACKDROP_MOBILE_MQ = "(max-width: 767px)";

/**
 * Pick desktop vs optional mobile backdrop src. Empty mobile → desktop.
 * Call only in the browser (uses matchMedia / network saveData).
 */
export function resolveBackdropSrc(desktopSrc: string, mobileSrc: string): string {
  const desktop = desktopSrc.trim();
  const mobile = mobileSrc.trim();
  if (!mobile) {
    return desktop;
  }
  if (typeof window === "undefined") {
    return desktop;
  }
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (window.matchMedia(BACKDROP_MOBILE_MQ).matches || connection?.saveData) {
    return mobile;
  }
  return desktop;
}

/** Poster for the active viewport: mobile poster when on phone and set, else desktop. */
export function resolveBackdropPoster(
  desktopPoster: string,
  mobilePoster: string,
  usingMobileSrc: boolean,
): string {
  if (usingMobileSrc) {
    return mobilePoster.trim() || desktopPoster.trim();
  }
  return desktopPoster.trim();
}
