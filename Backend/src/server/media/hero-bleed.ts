import type { Size } from "@/server/media/hero-source";

/** Colour is spread this many pixels past the silhouette (below this alpha it's rebuilt). */
const BLEED_RADIUS = 12;
const BLEED_MIN_ALPHA = 24;

export type BleedScratch = { known: Uint8Array; queue: Int32Array };

/**
 * Premultiplied stacked frame in, encoder frame out. The colour half is un-premultiplied
 * and spread a few pixels past the silhouette: the two halves are compressed separately,
 * so their edges blur differently, and a colour half that drops to black at the edge would
 * come back as a dark or bright rim once the player recombines them.
 */
export function toEncodedFrame(stacked: Buffer, size: Size, scratch: BleedScratch): Buffer {
  const { width: w, height: h } = size;
  const n = w * h;
  const half = n * 3;
  const { known, queue } = scratch;
  const out = Buffer.allocUnsafe(stacked.length);
  stacked.copy(out, half, half);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let solid = 0;
  for (let p = 0; p < n; p += 1) {
    const a = stacked[half + p * 3] ?? 0;
    const i = p * 3;
    if (a < BLEED_MIN_ALPHA) {
      known[p] = 0;
      continue;
    }
    const unmix = 255 / a;
    const r = Math.min(255, Math.round((stacked[i] ?? 0) * unmix));
    const g = Math.min(255, Math.round((stacked[i + 1] ?? 0) * unmix));
    const b = Math.min(255, Math.round((stacked[i + 2] ?? 0) * unmix));
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
    known[p] = 1;
    sumR += r;
    sumG += g;
    sumB += b;
    solid += 1;
  }

  let tail = 0;
  const isUnknown = (q: number) => known[q] === 0;
  for (let p = 0; p < n; p += 1) {
    if (known[p] !== 1) continue;
    const x = p % w;
    if ((x > 0 && isUnknown(p - 1)) || (x < w - 1 && isUnknown(p + 1)) || (p >= w && isUnknown(p - w)) || (p < n - w && isUnknown(p + w))) {
      queue[tail++] = p;
    }
  }
  let head = 0;
  for (let layer = 0; layer < BLEED_RADIUS && head < tail; layer += 1) {
    const layerEnd = tail;
    for (; head < layerEnd; head += 1) {
      const p = queue[head] ?? 0;
      const x = p % w;
      const claim = (q: number) => {
        if (known[q] === 0) {
          known[q] = 2;
          queue[tail++] = q;
        }
      };
      if (x > 0) claim(p - 1);
      if (x < w - 1) claim(p + 1);
      if (p >= w) claim(p - w);
      if (p < n - w) claim(p + w);
    }
    for (let k = layerEnd; k < tail; k += 1) {
      const q = queue[k] ?? 0;
      const x = q % w;
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      const take = (s: number) => {
        if (known[s] !== 1) return;
        r += out[s * 3] ?? 0;
        g += out[s * 3 + 1] ?? 0;
        b += out[s * 3 + 2] ?? 0;
        count += 1;
      };
      if (x > 0) take(q - 1);
      if (x < w - 1) take(q + 1);
      if (q >= w) take(q - w);
      if (q < n - w) take(q + w);
      const i = q * 3;
      out[i] = Math.round(r / Math.max(1, count));
      out[i + 1] = Math.round(g / Math.max(1, count));
      out[i + 2] = Math.round(b / Math.max(1, count));
    }
    for (let k = layerEnd; k < tail; k += 1) {
      known[queue[k] ?? 0] = 1;
    }
  }

  const fillR = solid > 0 ? Math.round(sumR / solid) : 0;
  const fillG = solid > 0 ? Math.round(sumG / solid) : 0;
  const fillB = solid > 0 ? Math.round(sumB / solid) : 0;
  for (let p = 0; p < n; p += 1) {
    if (known[p] !== 0) continue;
    const i = p * 3;
    out[i] = fillR;
    out[i + 1] = fillG;
    out[i + 2] = fillB;
  }
  return out;
}
