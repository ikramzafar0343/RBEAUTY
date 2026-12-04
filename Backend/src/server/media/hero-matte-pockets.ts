import type { Rgb } from "@/server/media/hero-matte-types";
import { channelChroma, isPunchablePlate } from "@/server/media/hero-plate";

/**
 * Clears studio-plate pockets under arms (open bays + sealed holes).
 * Kept O(pixels) — a large morphological erode here previously timed out HD encodes.
 */
export function clearPlatePockets(
  alphaOut: Uint8Array,
  premulOut: Uint8Array | null,
  rgb: Uint8Array,
  plate: Rgb,
  plateTolerance: number,
  w: number,
  h: number,
  queue: Int32Array,
): void {
  const n = w * h;
  const plateChroma = channelChroma(plate.r, plate.g, plate.b);
  const punchable = new Uint8Array(n);
  const core = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p += 1, i += 3) {
    if ((alphaOut[p] ?? 0) < 96) continue;
    if (isPunchablePlate(rgb[i] ?? 0, rgb[i + 1] ?? 0, rgb[i + 2] ?? 0, plate, plateTolerance, plateChroma)) {
      punchable[p] = 1;
    } else {
      core[p] = 1;
    }
  }

  // Exterior = border flood through anything that is not solid suit/core (incl. plate + transparent).
  const exterior = new Uint8Array(n);
  let head = 0;
  let tail = 0;
  const seed = (p: number) => {
    if (p < 0 || p >= n || exterior[p] || core[p]) return;
    exterior[p] = 1;
    queue[tail++] = p;
  };
  const lastRow = n - w;
  for (let x = 0; x < w; x += 1) {
    seed(x);
    seed(lastRow + x);
  }
  for (let y = 1; y < h - 1; y += 1) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  while (head < tail) {
    const p = queue[head++] ?? 0;
    const x = p % w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (p >= w) seed(p - w);
    if (p < lastRow) seed(p + w);
    if (x > 0 && p >= w) seed(p - w - 1);
    if (x < w - 1 && p >= w) seed(p - w + 1);
    if (x > 0 && p < lastRow) seed(p + w - 1);
    if (x < w - 1 && p < lastRow) seed(p + w + 1);
  }

  const clearAt = (p: number) => {
    alphaOut[p] = 0;
    punchable[p] = 0;
    if (premulOut) {
      const i = p * 3;
      premulOut[i] = 0;
      premulOut[i + 1] = 0;
      premulOut[i + 2] = 0;
    }
  };

  // Open / nearly-open plate bays reachable from the outside.
  for (let p = 0; p < n; p += 1) {
    if (exterior[p] && punchable[p]) clearAt(p);
  }

  // Sealed under-arm triangles: large plate islands fully enclosed by the suit.
  // Keep small enclosed detail (white blaze); threshold scales with frame size.
  const minHole = Math.max(500, Math.round(w * h * 0.006));
  const seen = new Uint8Array(n);
  for (let seedP = 0; seedP < n; seedP += 1) {
    if (seen[seedP] || !punchable[seedP]) continue;
    head = 0;
    tail = 0;
    queue[tail++] = seedP;
    seen[seedP] = 1;
    let size = 0;
    let touchesExterior = false;
    const start = tail - 1;
    while (head < tail) {
      const p = queue[head++] ?? 0;
      size += 1;
      if (exterior[p]) touchesExterior = true;
      const x = p % w;
      const visit = (q: number) => {
        if (q < 0 || q >= n || seen[q] || !punchable[q]) return;
        seen[q] = 1;
        queue[tail++] = q;
      };
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < lastRow) visit(p + w);
    }
    if (touchesExterior || size < minHole) continue;
    for (let i = start; i < tail; i += 1) {
      clearAt(queue[i] ?? 0);
    }
  }

  const touchesClear = (p: number) => {
    const x = p % w;
    return (
      (x > 0 && (alphaOut[p - 1] ?? 0) < 96) ||
      (x < w - 1 && (alphaOut[p + 1] ?? 0) < 96) ||
      (p >= w && (alphaOut[p - w] ?? 0) < 96) ||
      (p < lastRow && (alphaOut[p + w] ?? 0) < 96)
    );
  };

  // Peel 2px of leftover beige fringe around punched pockets / outer edge.
  for (let pass = 0; pass < 2; pass += 1) {
    tail = 0;
    for (let p = 0, i = 0; p < n; p += 1, i += 3) {
      const a = alphaOut[p] ?? 0;
      if (a < 1) continue;
      if (!isPunchablePlate(rgb[i] ?? 0, rgb[i + 1] ?? 0, rgb[i + 2] ?? 0, plate, plateTolerance, plateChroma)) {
        continue;
      }
      if (a < 96 || touchesClear(p)) {
        queue[tail++] = p;
      }
    }
    for (let i = 0; i < tail; i += 1) {
      clearAt(queue[i] ?? 0);
    }
  }

  // Speckles of plate on the silhouette (enclosed blaze does not touch clear pixels).
  const maxCrumb = Math.max(32, Math.round(w * h * 0.00045));
  seen.fill(0);
  for (let seedP = 0; seedP < n; seedP += 1) {
    if (seen[seedP] || (alphaOut[seedP] ?? 0) < 96) continue;
    const si = seedP * 3;
    if (!isPunchablePlate(rgb[si] ?? 0, rgb[si + 1] ?? 0, rgb[si + 2] ?? 0, plate, plateTolerance, plateChroma)) {
      continue;
    }
    head = 0;
    tail = 0;
    queue[tail++] = seedP;
    seen[seedP] = 1;
    let size = 0;
    let onEdge = false;
    const start = tail - 1;
    while (head < tail) {
      const p = queue[head++] ?? 0;
      size += 1;
      if (touchesClear(p)) onEdge = true;
      const x = p % w;
      const visit = (q: number) => {
        if (q < 0 || q >= n || seen[q] || (alphaOut[q] ?? 0) < 96) return;
        const qi = q * 3;
        if (!isPunchablePlate(rgb[qi] ?? 0, rgb[qi + 1] ?? 0, rgb[qi + 2] ?? 0, plate, plateTolerance, plateChroma)) {
          return;
        }
        seen[q] = 1;
        queue[tail++] = q;
      };
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < lastRow) visit(p + w);
    }
    if (!onEdge || size > maxCrumb) continue;
    for (let i = start; i < tail; i += 1) {
      clearAt(queue[i] ?? 0);
    }
  }
}
