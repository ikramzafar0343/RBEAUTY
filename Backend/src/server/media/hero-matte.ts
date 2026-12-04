/**
 * Soft matte for a subject filmed on a plain backdrop (white studio plate, black, or any
 * flat colour).
 *
 * The backdrop is flood-filled in from the frame border, so light areas enclosed by the
 * subject (a white blaze) stay solid. Pixels reachable from the backdrop through mixed,
 * lighter-than-subject colour get fractional alpha by projecting them onto the line
 * between the plate and the nearby solid colour. Colour is emitted premultiplied, and edge
 * pixels take the colour of the solid subject next to them rather than their own mix, so
 * no backdrop colour survives in the edges (no white halo on dark backgrounds).
 */
import { isolatePrimarySubject, measureMatteStats, morphCloseSilhouette } from "@/server/media/hero-matte-morph";
import { clearPlatePockets } from "@/server/media/hero-matte-pockets";
import { BACKDROP, segmentMatte, SKIN, SOLID } from "@/server/media/hero-matte-segment";
import type { MatteBuffers, MatteParams, MatteStats, Rgb } from "@/server/media/hero-matte-types";
import { clamp01 } from "@/server/media/hero-plate";

export { isolatePrimarySubject, morphCloseSilhouette } from "@/server/media/hero-matte-morph";
export { clearPlatePockets } from "@/server/media/hero-matte-pockets";
export {
  createMatteBuffers,
  type MatteBox,
  type MatteBuffers,
  type MatteParams,
  type MatteStats,
  type PlateEstimate,
  type Rgb,
} from "@/server/media/hero-matte-types";
export { combinePlates, defaultMatteParams, estimatePlate } from "@/server/media/hero-plate";

/** Below this plate→subject contrast the projection is unreliable; keep such edges solid. */
const MIN_CONTRAST = 40;

/**
 * Writes alpha (0–255, one byte per pixel) and, when `premulOut` is given, premultiplied
 * RGB (three bytes per pixel) for one frame.
 */
export function computeMatte(
  rgb: Uint8Array,
  plate: Rgb,
  params: MatteParams,
  buffers: MatteBuffers,
  alphaOut: Uint8Array,
  premulOut: Uint8Array | null,
): MatteStats {
  const { width: w, height: h, dist, state, queue, sums } = buffers;
  const n = w * h;
  const pr = plate.r;
  const pg = plate.g;
  const pb = plate.b;

  // 1)–3b) Plate distance, backdrop flood, mixed band and skin ring.
  const softCount = segmentMatte(rgb, plate, params, buffers);

  // 4) Summed-area tables of solid colour, for the local subject colour behind each edge.
  const [sumR, sumG, sumB, sumN] = sums;
  const stride = w + 1;
  let fallbackR = 0;
  let fallbackG = 0;
  let fallbackB = 0;
  for (let y = 0; y < h; y += 1) {
    let rowR = 0;
    let rowG = 0;
    let rowB = 0;
    let rowN = 0;
    const src = y * w;
    const above = y * stride;
    const here = (y + 1) * stride;
    for (let x = 0; x < w; x += 1) {
      const p = src + x;
      if (state[p] === SOLID) {
        const i = p * 3;
        rowR += rgb[i] ?? 0;
        rowG += rgb[i + 1] ?? 0;
        rowB += rgb[i + 2] ?? 0;
        rowN += 1;
      }
      sumR[here + x + 1] = (sumR[above + x + 1] ?? 0) + rowR;
      sumG[here + x + 1] = (sumG[above + x + 1] ?? 0) + rowG;
      sumB[here + x + 1] = (sumB[above + x + 1] ?? 0) + rowB;
      sumN[here + x + 1] = (sumN[above + x + 1] ?? 0) + rowN;
    }
  }
  const totalSolid = sumN[h * stride + w] ?? 0;
  if (totalSolid > 0) {
    fallbackR = (sumR[h * stride + w] ?? 0) / totalSolid;
    fallbackG = (sumG[h * stride + w] ?? 0) / totalSolid;
    fallbackB = (sumB[h * stride + w] ?? 0) / totalSolid;
  }

  // 5) Fractional alpha for the mixed band and the skin ring.
  const radius = params.colorRadius;
  const boxSum = (table: Uint32Array, x0: number, y0: number, x1: number, y1: number) =>
    (table[(y1 + 1) * stride + x1 + 1] ?? 0) -
    (table[y0 * stride + x1 + 1] ?? 0) -
    (table[(y1 + 1) * stride + x0] ?? 0) +
    (table[y0 * stride + x0] ?? 0);
  for (let k = 0; k < softCount; k += 1) {
    const p = queue[k] ?? 0;
    const x = p % w;
    const y = (p - x) / w;
    const x0 = x > radius ? x - radius : 0;
    const y0 = y > radius ? y - radius : 0;
    const x1 = x + radius < w ? x + radius : w - 1;
    const y1 = y + radius < h ? y + radius : h - 1;
    const count = boxSum(sumN, x0, y0, x1, y1);
    let fr = fallbackR;
    let fg = fallbackG;
    let fb = fallbackB;
    if (count > 0) {
      fr = boxSum(sumR, x0, y0, x1, y1) / count;
      fg = boxSum(sumG, x0, y0, x1, y1) / count;
      fb = boxSum(sumB, x0, y0, x1, y1) / count;
    }
    const ur = fr - pr;
    const ug = fg - pg;
    const ub = fb - pb;
    const contrast = ur * ur + ug * ug + ub * ub;
    let a: number;
    if (contrast < MIN_CONTRAST * MIN_CONTRAST) {
      a = state[p] === SKIN ? 1 : clamp01((dist[p] ?? 0) / 60);
    } else {
      const i = p * 3;
      const vr = (rgb[i] ?? 0) - pr;
      const vg = (rgb[i + 1] ?? 0) - pg;
      const vb = (rgb[i + 2] ?? 0) - pb;
      a = (vr * ur + vg * ug + vb * ub) / contrast;
    }
    // Gate codec noise to clear, and let nearly solid pixels land fully opaque.
    const alpha = Math.round(clamp01((a - 0.04) / 0.93) * 255);
    alphaOut[p] = alpha;
    if (premulOut) {
      const i = p * 3;
      const coverage = alpha / 255;
      premulOut[i] = Math.round(fr * coverage);
      premulOut[i + 1] = Math.round(fg * coverage);
      premulOut[i + 2] = Math.round(fb * coverage);
    }
  }

  // 6) Alpha and premultiplied colour for backdrop / solid pixels.
  for (let p = 0, i = 0; p < n; p += 1, i += 3) {
    const s = state[p];
    if (s === BACKDROP) {
      alphaOut[p] = 0;
      if (premulOut) {
        premulOut[i] = 0;
        premulOut[i + 1] = 0;
        premulOut[i + 2] = 0;
      }
    } else if (s === SOLID) {
      alphaOut[p] = 255;
      if (premulOut) {
        premulOut[i] = rgb[i] ?? 0;
        premulOut[i + 1] = rgb[i + 1] ?? 0;
        premulOut[i + 2] = rgb[i + 2] ?? 0;
      }
    }
  }

  // 7) Keep only the primary subject blob — leftover room/backdrop islands go transparent.
  isolatePrimarySubject(alphaOut, premulOut, w, h, queue);
  // 8) Close small holes punched through light clothing / jagged matte edges.
  // Keep radius small — hole-fill only; large radii dominate encode time on HD frames.
  morphCloseSilhouette(
    alphaOut,
    premulOut,
    rgb,
    w,
    h,
    Math.min(2, Math.max(1, Math.round(params.softReach / 4))),
    plate,
    params.plateTolerance,
  );
  // 9) Punch beige/white under-arm pockets (open bays + sealed plate holes).
  clearPlatePockets(alphaOut, premulOut, rgb, plate, params.plateTolerance, w, h, queue);
  return measureMatteStats(alphaOut, w, h, params.headFraction);
}
