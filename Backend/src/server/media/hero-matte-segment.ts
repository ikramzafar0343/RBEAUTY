import type { MatteBuffers, MatteParams, Rgb } from "@/server/media/hero-matte-types";
import { channelChroma, isPlateLikePixel } from "@/server/media/hero-plate";

/** Pixel classes written to `MatteBuffers.state`. */
export const SOLID = 0;
export const BACKDROP = 1;
export const MIXED = 2;
export const SKIN = 3;

/**
 * Steps 1–3b of computeMatte: plate distance, border flood of the backdrop, the mixed band
 * reachable from it, and the outermost solid ring ("skin"). The soft pixels (mixed + skin)
 * are left in `buffers.queue[0, softCount)`; returns softCount.
 */
export function segmentMatte(rgb: Uint8Array, plate: Rgb, params: MatteParams, buffers: MatteBuffers): number {
  const { width: w, height: h, dist, state, depth, queue } = buffers;
  const n = w * h;
  const pr = plate.r;
  const pg = plate.g;
  const pb = plate.b;

  const plateChroma = channelChroma(pr, pg, pb);

  // 1) Distance of every pixel from the plate colour.
  for (let p = 0, i = 0; p < n; p += 1, i += 3) {
    const dr = (rgb[i] ?? 0) - pr;
    const dg = (rgb[i + 1] ?? 0) - pg;
    const db = (rgb[i + 2] ?? 0) - pb;
    dist[p] = Math.sqrt(dr * dr + dg * dg + db * db);
  }
  state.fill(SOLID);

  // 2) Flood backdrop from the border — only near-neutral plate-like pixels (beige/white).
  // Tinted clothing (blue suit) stays subject even when luma is close to the wall.
  const plateTolerance = params.plateTolerance;
  let head = 0;
  let tail = 0;
  const seedBackdrop = (p: number) => {
    if (state[p] !== SOLID) return;
    const i = p * 3;
    if (
      !isPlateLikePixel(
        rgb[i] ?? 0,
        rgb[i + 1] ?? 0,
        rgb[i + 2] ?? 0,
        plate,
        dist[p] ?? 0,
        plateTolerance,
        plateChroma,
      )
    ) {
      return;
    }
    state[p] = BACKDROP;
    queue[tail++] = p;
  };
  const lastRow = n - w;
  for (let x = 0; x < w; x += 1) {
    seedBackdrop(x);
    seedBackdrop(lastRow + x);
  }
  for (let y = 1; y < h - 1; y += 1) {
    seedBackdrop(y * w);
    seedBackdrop(y * w + w - 1);
  }
  while (head < tail) {
    const p = queue[head++] ?? 0;
    const x = p % w;
    if (x > 0) seedBackdrop(p - 1);
    if (x < w - 1) seedBackdrop(p + 1);
    if (p >= w) seedBackdrop(p - w);
    if (p < lastRow) seedBackdrop(p + w);
  }

  // 3) Mixed band: soft edge only through plate-like (or near-plate) neighbours.
  const mixTolerance = params.mixTolerance;
  const reach = params.softReach;
  const isBackdrop = (q: number) => state[q] === BACKDROP;
  const canMix = (q: number) => {
    if (state[q] !== SOLID || (dist[q] ?? 0) >= mixTolerance) return false;
    const i = q * 3;
    // Allow a wider mix band for AA edges, but still block strong hue (suit vs wall).
    return isPlateLikePixel(
      rgb[i] ?? 0,
      rgb[i + 1] ?? 0,
      rgb[i + 2] ?? 0,
      plate,
      dist[q] ?? 0,
      mixTolerance,
      plateChroma,
    );
  };
  head = 0;
  tail = 0;
  for (let p = 0; p < n; p += 1) {
    if (!canMix(p)) continue;
    const x = p % w;
    if (
      (x > 0 && isBackdrop(p - 1)) ||
      (x < w - 1 && isBackdrop(p + 1)) ||
      (p >= w && isBackdrop(p - w)) ||
      (p < lastRow && isBackdrop(p + w))
    ) {
      state[p] = MIXED;
      depth[p] = 1;
      queue[tail++] = p;
    }
  }
  while (head < tail) {
    const p = queue[head++] ?? 0;
    const d = depth[p] ?? 0;
    if (d >= reach) continue;
    const x = p % w;
    const visit = (q: number) => {
      if (canMix(q)) {
        state[q] = MIXED;
        depth[q] = d + 1;
        queue[tail++] = q;
      }
    };
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < lastRow) visit(p + w);
  }

  // 3b) The outermost solid ring is still an anti-aliased step; give it computed alpha too.
  const isOpen = (q: number) => state[q] === BACKDROP || state[q] === MIXED;
  for (let p = 0; p < n; p += 1) {
    if (state[p] !== SOLID) continue;
    const x = p % w;
    if (
      (x > 0 && isOpen(p - 1)) ||
      (x < w - 1 && isOpen(p + 1)) ||
      (p >= w && isOpen(p - w)) ||
      (p < lastRow && isOpen(p + w))
    ) {
      state[p] = SKIN;
      queue[tail++] = p;
    }
  }
  return tail;
}
