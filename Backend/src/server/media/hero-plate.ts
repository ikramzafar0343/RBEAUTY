import type { MatteParams, PlateEstimate, Rgb } from "@/server/media/hero-matte-types";

/** Max chroma (max-min channel) above the plate’s chroma still treated as wall/beige. */
export const PLATE_CHROMA_SLACK = 28;
/** Chromatic residual from plate beyond this → subject (e.g. blue suit vs beige wall). */
const PLATE_CHROM_DIST_MAX = 22;

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function channelChroma(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** True when a pixel looks like the studio plate (neutral beige/white), not tinted clothing. */
export function isPlateLikePixel(
  r: number,
  g: number,
  b: number,
  plate: Rgb,
  dist: number,
  plateTolerance: number,
  plateChroma: number,
): boolean {
  if (dist >= plateTolerance) {
    return false;
  }
  const c = channelChroma(r, g, b);
  if (c > plateChroma + PLATE_CHROMA_SLACK && c > 35) {
    return false;
  }
  const dr = r - plate.r;
  const dg = g - plate.g;
  const db = b - plate.b;
  const mean = (dr + dg + db) / 3;
  const chromDist = Math.hypot(dr - mean, dg - mean, db - mean);
  return chromDist <= PLATE_CHROM_DIST_MAX;
}

function plateFromOffsets(
  rgb: Uint8Array,
  offsets: readonly number[],
  matchDistance: number,
  minCoverage: number,
): PlateEstimate | null {
  if (offsets.length < 12) {
    return null;
  }
  const median = (channel: number) => {
    const values = offsets.map((offset) => rgb[offset + channel] ?? 0).sort((a, b) => a - b);
    return values[values.length >> 1] ?? 0;
  };
  const r0 = median(0);
  const g0 = median(1);
  const b0 = median(2);

  let sr = 0;
  let sg = 0;
  let sb = 0;
  const accepted: number[] = [];
  for (const offset of offsets) {
    const r = rgb[offset] ?? 0;
    const g = rgb[offset + 1] ?? 0;
    const b = rgb[offset + 2] ?? 0;
    const d = Math.hypot(r - r0, g - g0, b - b0);
    if (d <= matchDistance) {
      sr += r;
      sg += g;
      sb += b;
      accepted.push(offset);
    }
  }
  const coverage = accepted.length / offsets.length;
  if (coverage < minCoverage || accepted.length < 8) {
    return null;
  }
  const r = sr / accepted.length;
  const g = sg / accepted.length;
  const b = sb / accepted.length;
  const distances = accepted
    .map((offset) => Math.hypot((rgb[offset] ?? 0) - r, (rgb[offset + 1] ?? 0) - g, (rgb[offset + 2] ?? 0) - b))
    .sort((x, y) => x - y);
  const spread = distances[Math.floor((distances.length - 1) * 0.9)] ?? 0;
  return { r, g, b, spread, coverage };
}

/**
 * Plate colour from the top edge and upper sides only.
 * Lower sides/bottom often hit arms or a waist crop and would poison the plate
 * (e.g. light suit sampled as “backdrop” → room stays opaque, subject gets eaten).
 */
export function estimatePlate(rgb: Uint8Array, width: number, height: number): PlateEstimate | null {
  const step = Math.max(1, Math.round(Math.min(width, height) / 240));
  const sideRows = Math.max(1, Math.round(height * 0.45));
  const border: number[] = [];
  const topEdge: number[] = [];
  for (let x = 0; x < width; x += step) {
    const top = x * 3;
    border.push(top);
    topEdge.push(top);
  }
  for (let y = step; y < sideRows; y += step) {
    border.push(y * width * 3);
    border.push((y * width + width - 1) * 3);
  }

  // Prefer a clean top edge; then full upper-border with looser lighting tolerance.
  return (
    plateFromOffsets(rgb, topEdge, 40, 0.6) ??
    plateFromOffsets(rgb, border, 36, 0.35) ??
    plateFromOffsets(rgb, border, 55, 0.25) ??
    plateFromOffsets(rgb, topEdge, 58, 0.45)
  );
}

/** Median plate across frames — one stable backdrop colour keeps edges from flickering. */
export function combinePlates(plates: readonly PlateEstimate[]): PlateEstimate | null {
  if (plates.length === 0) {
    return null;
  }
  const pick = (key: keyof PlateEstimate) => {
    const values = plates.map((plate) => plate[key]).sort((a, b) => a - b);
    return values[values.length >> 1] ?? 0;
  };
  return { r: pick("r"), g: pick("g"), b: pick("b"), spread: pick("spread"), coverage: pick("coverage") };
}

export function defaultMatteParams(width: number, height: number, plate: PlateEstimate): MatteParams {
  const scale = Math.max(width, height) / 1080;
  return {
    plateTolerance: Math.min(56, Math.max(14, plate.spread * 2.8 + 14)),
    mixTolerance: 155,
    softReach: Math.max(2, Math.round(13 * scale)),
    colorRadius: Math.max(2, Math.round(6 * scale)),
    headFraction: 0.68,
  };
}

/** Neutral light backdrop — includes shadowed plate that fails a tight plateTolerance. */
export function isPunchablePlate(
  r: number,
  g: number,
  b: number,
  plate: Rgb,
  plateTolerance: number,
  plateChroma: number,
): boolean {
  const dist = Math.hypot(r - plate.r, g - plate.g, b - plate.b);
  if (isPlateLikePixel(r, g, b, plate, dist, plateTolerance * 1.35, plateChroma)) {
    return true;
  }
  const chroma = channelChroma(r, g, b);
  if (chroma > plateChroma + PLATE_CHROMA_SLACK + 14 && chroma > 40) {
    return false;
  }
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const plateLuma = 0.299 * plate.r + 0.587 * plate.g + 0.114 * plate.b;
  // Shadowed beige wall still reads as backdrop if neutral and not too dark.
  return luma >= 145 && Math.abs(luma - plateLuma) <= plateTolerance * 1.8 && dist <= plateTolerance * 2.2;
}
