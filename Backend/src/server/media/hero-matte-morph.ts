import type { MatteStats, Rgb } from "@/server/media/hero-matte-types";
import { channelChroma, isPlateLikePixel } from "@/server/media/hero-plate";

/**
 * Dilate then erode the silhouette to seal small interior holes without growing the outline much.
 */
export function morphCloseSilhouette(
  alphaOut: Uint8Array,
  premulOut: Uint8Array | null,
  rgb: Uint8Array,
  w: number,
  h: number,
  radius: number,
  plate?: Rgb,
  plateTolerance?: number,
): void {
  const n = w * h;
  const rad = Math.max(1, Math.min(radius, 4));
  const src = new Uint8Array(n);
  for (let p = 0; p < n; p += 1) {
    src[p] = (alphaOut[p] ?? 0) >= 96 ? 1 : 0;
  }
  const plateChroma = plate ? channelChroma(plate.r, plate.g, plate.b) : 0;
  const tol = plateTolerance ?? 0;
  const isPlateAt = (p: number) => {
    if (!plate) return false;
    const i = p * 3;
    const r = rgb[i] ?? 0;
    const g = rgb[i + 1] ?? 0;
    const b = rgb[i + 2] ?? 0;
    const dist = Math.hypot(r - plate.r, g - plate.g, b - plate.b);
    return isPlateLikePixel(r, g, b, plate, dist, tol, plateChroma);
  };
  const dilate = (input: Uint8Array): Uint8Array => {
    const out = new Uint8Array(n);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let on = 0;
        for (let dy = -rad; dy <= rad && !on; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -rad; dx <= rad; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            if (input[yy * w + xx]) {
              on = 1;
              break;
            }
          }
        }
        out[y * w + x] = on;
      }
    }
    return out;
  };
  const erode = (input: Uint8Array): Uint8Array => {
    const out = new Uint8Array(n);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let on = 1;
        for (let dy = -rad; dy <= rad && on; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) {
            on = 0;
            break;
          }
          for (let dx = -rad; dx <= rad; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= w || !input[yy * w + xx]) {
              on = 0;
              break;
            }
          }
        }
        out[y * w + x] = on;
      }
    }
    return out;
  };

  // Close = dilate then erode, but only *add* filled holes — never shrink the outline
  // (eroding would pull subjects off the frame edge and break clipped detection).
  // Never fill plate-coloured gaps (under-arm beige) back in as subject.
  const closed = erode(dilate(src));
  for (let p = 0, i = 0; p < n; p += 1, i += 3) {
    if (closed[p] && !src[p] && !isPlateAt(p)) {
      alphaOut[p] = 255;
      if (premulOut) {
        premulOut[i] = rgb[i] ?? 0;
        premulOut[i + 1] = rgb[i + 1] ?? 0;
        premulOut[i + 2] = rgb[i + 2] ?? 0;
      }
    }
  }
}

/**
 * After the plate flood, leftover backdrop often remains as opaque islands.
 * Keep the largest subject component (prefer one touching the bottom edge), clear the rest.
 */
export function isolatePrimarySubject(
  alphaOut: Uint8Array,
  premulOut: Uint8Array | null,
  w: number,
  h: number,
  queue: Int32Array,
): void {
  const n = w * h;
  const labels = new Int32Array(n);
  labels.fill(-1);
  const areas: number[] = [];
  const touchesBottom: boolean[] = [];
  let labelCount = 0;
  const opaqueAt = (p: number) => (alphaOut[p] ?? 0) >= 96;

  for (let seed = 0; seed < n; seed += 1) {
    if (!opaqueAt(seed) || labels[seed] !== -1) continue;
    const id = labelCount;
    labelCount += 1;
    areas[id] = 0;
    touchesBottom[id] = false;
    let head = 0;
    let tail = 0;
    queue[tail++] = seed;
    labels[seed] = id;
    while (head < tail) {
      const p = queue[head++] ?? 0;
      areas[id] = (areas[id] ?? 0) + 1;
      const x = p % w;
      const y = (p - x) / w;
      if (y >= h - 1) touchesBottom[id] = true;
      const visit = (q: number) => {
        if (q < 0 || q >= n || labels[q] !== -1 || !opaqueAt(q)) return;
        labels[q] = id;
        queue[tail++] = q;
      };
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < n - w) visit(p + w);
    }
  }

  let keep = -1;
  let keepArea = 0;
  for (let id = 0; id < labelCount; id += 1) {
    const area = areas[id] ?? 0;
    if (touchesBottom[id] && area > keepArea) {
      keep = id;
      keepArea = area;
    }
  }
  if (keep < 0) {
    for (let id = 0; id < labelCount; id += 1) {
      const area = areas[id] ?? 0;
      if (area > keepArea) {
        keep = id;
        keepArea = area;
      }
    }
  }

  for (let p = 0, i = 0; p < n; p += 1, i += 3) {
    if (keep >= 0 && labels[p] === keep) continue;
    alphaOut[p] = 0;
    if (premulOut) {
      premulOut[i] = 0;
      premulOut[i + 1] = 0;
      premulOut[i + 2] = 0;
    }
  }
}

export function measureMatteStats(alphaOut: Uint8Array, w: number, h: number, headFraction: number): MatteStats {
  const n = w * h;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let opaque = 0;
  for (let p = 0; p < n; p += 1) {
    const a = alphaOut[p] ?? 0;
    if (a > 8) {
      const x = p % w;
      const y = (p - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (a >= 128) opaque += 1;
  }

  let contact = 0;
  const headRows = Math.round(h * headFraction);
  for (let x = 0; x < w; x += 1) {
    if ((alphaOut[x] ?? 0) >= 128) contact += 1;
  }
  for (let y = 0; y < headRows; y += 1) {
    if ((alphaOut[y * w] ?? 0) >= 128) contact += 1;
    if ((alphaOut[y * w + w - 1] ?? 0) >= 128) contact += 1;
  }

  return {
    box: maxX >= minX && maxY >= minY ? { minX, minY, maxX, maxY } : null,
    coverage: opaque / n,
    clipped: contact > Math.max(2, Math.round(h * 0.01)),
  };
}
