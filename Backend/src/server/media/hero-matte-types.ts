export type Rgb = { r: number; g: number; b: number };

export type PlateEstimate = Rgb & {
  /** 90th-percentile distance of the accepted border samples from the plate. */
  spread: number;
  /** Share of border samples that matched the plate. */
  coverage: number;
};

export type MatteParams = {
  /** A border-connected pixel closer than this to the plate is backdrop. */
  plateTolerance: number;
  /** Pixels closer than this to the plate may be a mix of plate and subject (hair, edges). */
  mixTolerance: number;
  /** How far (px) a mixed edge may reach in from the backdrop. */
  softReach: number;
  /** Window radius (px) used to sample the solid colour behind an edge pixel. */
  colorRadius: number;
  /** Top fraction of rows where touching a side border counts as a clipped subject. */
  headFraction: number;
};

export type MatteBox = { minX: number; minY: number; maxX: number; maxY: number };

export type MatteStats = {
  /** Bounds of pixels with visible alpha, or null for an empty frame. */
  box: MatteBox | null;
  /** Fraction of pixels that are at least half opaque. */
  coverage: number;
  /** Subject touches the top border, or a side border within the head rows. */
  clipped: boolean;
};

export type MatteBuffers = {
  width: number;
  height: number;
  dist: Uint16Array;
  state: Uint8Array;
  depth: Uint8Array;
  queue: Int32Array;
  /** Summed-area tables of solid pixels: r, g, b, count. */
  sums: [Uint32Array, Uint32Array, Uint32Array, Uint32Array];
};

export function createMatteBuffers(width: number, height: number): MatteBuffers {
  const pixels = width * height;
  const tableSize = (width + 1) * (height + 1);
  return {
    width,
    height,
    dist: new Uint16Array(pixels),
    state: new Uint8Array(pixels),
    depth: new Uint8Array(pixels),
    queue: new Int32Array(pixels),
    sums: [
      new Uint32Array(tableSize),
      new Uint32Array(tableSize),
      new Uint32Array(tableSize),
      new Uint32Array(tableSize),
    ],
  };
}
