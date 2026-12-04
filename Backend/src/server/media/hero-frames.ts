import sharp from "sharp";

import type { MatteBox } from "@/server/media/hero-matte";
import type { Rect, Size } from "@/server/media/hero-source";

export function unionBox(a: MatteBox | null, b: MatteBox | null): MatteBox | null {
  if (!a || !b) {
    return a ?? b;
  }
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function evenSpan(start: number, end: number, limit: number): [number, number] {
  if ((end - start) % 2 === 0) {
    return [start, end];
  }
  if (end < limit) {
    return [start, end + 1];
  }
  return start > 0 ? [start - 1, end] : [start, end - 1];
}

/** Maps an analysis-frame box to a padded, even-sized crop of the working frame. */
export function cropRect(box: MatteBox, from: Size, to: Size): Rect {
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  const pad = Math.round(Math.max(to.width, to.height) * 0.02) + Math.ceil(Math.max(sx, sy));
  const [x0, x1] = evenSpan(
    Math.max(0, Math.floor(box.minX * sx) - pad),
    Math.min(to.width, Math.ceil((box.maxX + 1) * sx) + pad),
    to.width,
  );
  const [y0, y1] = evenSpan(
    Math.max(0, Math.floor(box.minY * sy) - pad),
    Math.min(to.height, Math.ceil((box.maxY + 1) * sy) + pad),
    to.height,
  );
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * Where the subject runs off the left, right or top of the source frame, fade it out over a
 * short band instead of ending on a hard straight cut. The bottom stays solid: it tucks
 * under the hero ribbon.
 */
export function featherFrameEdges(alpha: Uint8Array, premul: Uint8Array, size: Size, requestedBand: number): void {
  const { width: w, height: h } = size;
  const band = Math.max(1, Math.min(requestedBand, Math.floor(w / 4), Math.floor(h / 4)));
  const fade = (distance: number) => {
    const t = Math.min(1, (distance + 0.5) / band);
    return t * t * (3 - 2 * t);
  };
  const apply = (p: number, factor: number) => {
    const a = alpha[p] ?? 0;
    if (factor >= 1 || a === 0) return;
    alpha[p] = Math.round(a * factor);
    const i = p * 3;
    premul[i] = Math.round((premul[i] ?? 0) * factor);
    premul[i + 1] = Math.round((premul[i + 1] ?? 0) * factor);
    premul[i + 2] = Math.round((premul[i + 2] ?? 0) * factor);
  };
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    if (y < band) {
      const top = fade(y);
      for (let x = 0; x < w; x += 1) {
        apply(row + x, Math.min(top, fade(x), fade(w - 1 - x)));
      }
      continue;
    }
    for (let x = 0; x < band; x += 1) {
      const factor = fade(x);
      apply(row + x, factor);
      apply(row + w - 1 - x, factor);
    }
  }
}

/** Crop → stacked frame: premultiplied colour on top, matte as grey below. */
export function stackFrame(premul: Uint8Array, alpha: Uint8Array, stride: number, crop: Rect): Buffer {
  const rowBytes = crop.width * 3;
  const out = Buffer.allocUnsafe(rowBytes * crop.height * 2);
  const half = rowBytes * crop.height;
  for (let y = 0; y < crop.height; y += 1) {
    const rowStart = (crop.y + y) * stride + crop.x;
    out.set(premul.subarray(rowStart * 3, rowStart * 3 + rowBytes), y * rowBytes);
    let o = half + y * rowBytes;
    for (let x = 0; x < crop.width; x += 1) {
      const a = alpha[rowStart + x] ?? 0;
      out[o] = a;
      out[o + 1] = a;
      out[o + 2] = a;
      o += 3;
    }
  }
  return out;
}

export async function posterWebp(encoded: Buffer, size: Size): Promise<Buffer> {
  const pixels = size.width * size.height;
  const half = pixels * 3;
  const rgba = Buffer.alloc(pixels * 4);
  for (let p = 0; p < pixels; p += 1) {
    const i = p * 3;
    const o = p * 4;
    rgba[o] = encoded[i] ?? 0;
    rgba[o + 1] = encoded[i + 1] ?? 0;
    rgba[o + 2] = encoded[i + 2] ?? 0;
    rgba[o + 3] = encoded[half + i] ?? 0;
  }
  return sharp(rgba, { raw: { width: size.width, height: size.height, channels: 4 } })
    .webp({ quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true })
    .toBuffer();
}
