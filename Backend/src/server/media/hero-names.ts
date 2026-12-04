import type { LoopPlan } from "@/server/media/hero-loop";

/** The storefront recognises stacked-alpha files by these suffixes. */
export const HERO_ALPHA_SUFFIX = {
  hd: "-alpha-hd.mp4",
  sd: "-alpha-sd.mp4",
  poster: "-alpha-poster.webp",
} as const;

export function isStackedAlphaVideoName(name: string): boolean {
  return /-alpha-(hd|sd)\.mp4$/i.test(name);
}

/** The clip can't be turned into a cutout; the message is meant for the admin. */
export class HeroVideoError extends Error {
  override name = "HeroVideoError";
}

export type PrerenderHeroInput = {
  inputPath: string;
  outputDir: string;
  basename: string;
  /** Defaults to outputDir. */
  posterDir?: string;
  signal?: AbortSignal;
};

export type PrerenderHeroResult = {
  src: string;
  mobileSrc: string;
  posterSrc: string;
  width: number;
  height: number;
  fps: number;
  frames: number;
  plan: LoopPlan;
};
