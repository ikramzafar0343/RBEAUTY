/**
 * Studio plate only — bright near-white with very low saturation.
 * Cream/beige garments (suits) must NOT match; they sit below these thresholds.
 */
export function isBackdrop(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const lum = (r + g + b) / 3;
  // Pure / near-white plate (strict).
  if (r > 242 && g > 242 && b > 242 && sat < 0.04) return true;
  // Soft studio grey-white (border flood only — still strict vs beige fabric).
  if (sat < 0.055 && lum > 236) return true;
  if (sat < 0.035 && lum > 228) return true;
  return false;
}

export function isNearWhiteFringe(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const lum = (r + g + b) / 3;
  // Broad enough to catch jagged studio fringe; still below typical beige fabric (~lum 180–200, sat ~0.1).
  return (sat < 0.14 && lum > 205) || (sat < 0.08 && lum > 198);
}

/** Erode exterior near-white (incl. fully opaque) so leftover plate halos disappear. */
export function erodeExteriorWhite(rgba: Buffer, w: number, h: number, iterations = 3): void {
  const idx = (x: number, y: number) => (y * w + x) * 4;
  for (let iter = 0; iter < iterations; iter++) {
    const kill: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y);
        const a = rgba[i + 3]!;
        if (a < 8) continue;
        if (!isNearWhiteFringe(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!)) continue;
        let touchesClear = false;
        for (const [dx, dy] of NEIGH8) {
          if (rgba[idx(x + dx, y + dy) + 3]! < 16) {
            touchesClear = true;
            break;
          }
        }
        if (touchesClear) kill.push(i);
      }
    }
    for (const i of kill) rgba[i + 3] = 0;
  }
}

const NEIGH8 = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/**
 * Multi-pass color decontamination + fringe kill.
 * Partial-alpha / edge pixels get subject RGB (not plate white) so maroon boards
 * never show a white halo.
 */
export function defringeRgba(rgba: Buffer, w: number, h: number, passes = 3): void {
  const idx = (x: number, y: number) => (y * w + x) * 4;

  for (let pass = 0; pass < passes; pass++) {
    const next = Buffer.from(rgba);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y);
        const a = rgba[i + 3]!;
        if (a < 4) continue;

        let touchesClear = false;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sn = 0;
        for (const [dx, dy] of NEIGH8) {
          const n = idx(x + dx, y + dy);
          const na = rgba[n + 3]!;
          if (na < 16) {
            touchesClear = true;
            continue;
          }
          if (na > 200) {
            const nr = rgba[n]!;
            const ng = rgba[n + 1]!;
            const nb = rgba[n + 2]!;
            // Prefer non-white subject neighbors for decontamination.
            if (!isNearWhiteFringe(nr, ng, nb)) {
              sr += nr;
              sg += ng;
              sb += nb;
              sn += 1;
            }
          }
        }

        const r = rgba[i]!;
        const g = rgba[i + 1]!;
        const b = rgba[i + 2]!;

        if (touchesClear && isNearWhiteFringe(r, g, b)) {
          // White fringe on the cut edge — drop it entirely.
          next[i + 3] = 0;
          continue;
        }

        if (touchesClear && sn > 0) {
          next[i] = Math.round(sr / sn);
          next[i + 1] = Math.round(sg / sn);
          next[i + 2] = Math.round(sb / sn);
          // Soften partial plate bleed without leaving white RGB.
          if (a < 250 && isNearWhiteFringe(r, g, b)) {
            next[i + 3] = Math.min(a, 180);
          }
          continue;
        }

        // Interior-ish partial alpha with white cast — pull subject color anyway.
        if (a < 240 && sn > 0 && isNearWhiteFringe(r, g, b)) {
          next[i] = Math.round(sr / sn);
          next[i + 1] = Math.round(sg / sn);
          next[i + 2] = Math.round(sb / sn);
        }
      }
    }
    next.copy(rgba);
  }

  // Kill exterior near-white even when fully opaque (the jagged “border” halo).
  erodeExteriorWhite(rgba, w, h, 3);
}

export function toRgbaBuffer(data: Buffer, w: number, h: number, channels: number): Buffer {
  if (channels === 4) {
    return Buffer.from(data);
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * channels;
    const d = i * 4;
    rgba[d] = data[o]!;
    rgba[d + 1] = data[o + 1]!;
    rgba[d + 2] = data[o + 2]!;
    rgba[d + 3] = channels >= 4 ? data[o + 3]! : 255;
  }
  return rgba;
}
