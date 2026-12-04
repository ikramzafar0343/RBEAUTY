/**
 * Hero cutout: a clip of the subject on a plain backdrop becomes a looping stacked-alpha
 * H.264 pair (desktop + mobile) and a WebP poster of the loop's first frame.
 *
 * Stacked alpha: the top half of every frame is colour (straight, spread past the edges),
 * the bottom half the matte as grey. The storefront recombines the halves in a WebGL
 * shader, so every browser (iOS Safari included) plays it on the hardware decoder with no
 * per-frame CPU work.
 *
 * Pass 1 decodes a small copy of the clip to find the backdrop, the frames with the subject
 * fully in shot, the loop and the crop. Pass 2 mattes the frames the loop uses at working
 * size, then one ffmpeg encodes both sizes from the composed loop.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { logger } from "@/lib/logger";
import { toEncodedFrame } from "@/server/media/hero-bleed";
import { type Encoder, encoderArgs, startEncoder } from "@/server/media/hero-encoder";
import { clearHeroPartFiles, publicUrlFor, renameWhenFree, rmWhenFree } from "@/server/media/hero-files";
import { composeFrame, FrameStore } from "@/server/media/hero-frame-store";
import { cropRect, featherFrameEdges, posterWebp, stackFrame, unionBox } from "@/server/media/hero-frames";
import { type LoopPlan, planFrames, planSources } from "@/server/media/hero-loop";
import {
  combinePlates,
  computeMatte,
  createMatteBuffers,
  defaultMatteParams,
  estimatePlate,
  type MatteBox,
  type PlateEstimate,
} from "@/server/media/hero-matte";
import {
  HERO_ALPHA_SUFFIX,
  HeroVideoError,
  type PrerenderHeroInput,
  type PrerenderHeroResult,
} from "@/server/media/hero-names";
import { prerenderOpaqueHero } from "@/server/media/hero-opaque";
import { analysisSize, decodeFrames, even, probeSource, SD_SCALE, workingSize } from "@/server/media/hero-source";

export {
  HERO_ALPHA_SUFFIX,
  HeroVideoError,
  isStackedAlphaVideoName,
  type PrerenderHeroInput,
  type PrerenderHeroResult,
} from "@/server/media/hero-names";

/** Fade band, as a share of the frame width, where the subject leaves a side or the top. */
const EDGE_FEATHER = 0.03;
/** Loop source frames above this size are kept in a temp file instead of memory. */
const MEMORY_FRAME_BUDGET = 192 * 1024 * 1024;
const JOB_TIMEOUT_MS = 150_000;
const OPAQUE_FALLBACK_TIMEOUT_MS = 60_000;

let jobTail: Promise<unknown> = Promise.resolve();

/** One render at a time: each holds a few hundred MB and all cores for a while. */
function enqueueJob<T>(fn: () => Promise<T>): Promise<T> {
  const run = jobTail.then(fn, fn);
  jobTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function prerenderOnce(input: PrerenderHeroInput, signal: AbortSignal): Promise<PrerenderHeroResult> {
  const info = await probeSource(input.inputPath, signal);
  const work = workingSize(info);
  const low = analysisSize(work);

  const lowFrames: Buffer[] = [];
  for await (const frame of decodeFrames(input.inputPath, info, low, signal)) {
    lowFrames.push(frame);
  }
  if (lowFrames.length < Math.max(24, Math.round(info.fps * 2))) {
    throw new HeroVideoError("The hero clip is too short. Use at least 2 seconds of footage.");
  }

  const estimates = lowFrames
    .map((frame) => estimatePlate(frame, low.width, low.height))
    .filter((estimate): estimate is PlateEstimate => estimate !== null);
  // Accept as soon as a solid minority of frames agree — real clips flicker under auto-exposure.
  const plateFloor = Math.max(4, Math.floor(lowFrames.length * 0.18));
  const plate = estimates.length >= plateFloor ? combinePlates(estimates) : null;
  if (!plate) {
    throw new HeroVideoError(
      "The hero clip needs a plain, evenly lit background (a white studio backdrop works best).",
    );
  }

  const lowParams = defaultMatteParams(low.width, low.height, plate);
  const lowBuffers = createMatteBuffers(low.width, low.height);
  const lowAlpha = new Uint8Array(low.width * low.height);
  const lowPremul = new Uint8Array(low.width * low.height * 3);
  const boxes: Array<MatteBox | null> = [];
  for (const frame of lowFrames) {
    const stats = computeMatte(frame, plate, lowParams, lowBuffers, lowAlpha, lowPremul);
    boxes.push(stats.box);
  }
  const frameCount = lowFrames.length;
  lowFrames.length = 0;

  // Full-clip transparent matte: every analyzed frame is cut out (no loop trim).
  const plan: LoopPlan = { kind: "cut", start: 0, end: frameCount, crossfade: 0 };
  const sources = planSources(plan);
  const mixes = planFrames(plan);

  let union: MatteBox | null = null;
  for (let k = sources.first; k <= sources.last; k += 1) {
    union = unionBox(union, boxes[k] ?? null);
  }
  if (!union) {
    throw new HeroVideoError("Couldn't find a subject in the hero clip.");
  }
  const crop = cropRect(union, low, work);
  const sdHeight = even(crop.height * SD_SCALE);
  const sd = { width: even((crop.width * sdHeight) / crop.height), height: sdHeight };

  const posterDir = input.posterDir ?? input.outputDir;
  await mkdir(input.outputDir, { recursive: true });
  await mkdir(posterDir, { recursive: true });
  const names = {
    hd: `${input.basename}${HERO_ALPHA_SUFFIX.hd}`,
    sd: `${input.basename}${HERO_ALPHA_SUFFIX.sd}`,
    poster: `${input.basename}${HERO_ALPHA_SUFFIX.poster}`,
  };
  const finalPaths = {
    hd: path.join(input.outputDir, names.hd),
    sd: path.join(input.outputDir, names.sd),
    poster: path.join(posterDir, names.poster),
  };
  const partPaths = {
    hd: `${finalPaths.hd}.part`,
    sd: `${finalPaths.sd}.part`,
    poster: `${finalPaths.poster}.part`,
  };

  const frameBytes = crop.width * crop.height * 6;
  const store = new FrameStore(frameBytes, (sources.last - sources.first + 1) * frameBytes > MEMORY_FRAME_BUDGET);
  let encoder: Encoder | null = null;
  try {
    const params = defaultMatteParams(work.width, work.height, plate);
    const buffers = createMatteBuffers(work.width, work.height);
    const alpha = new Uint8Array(work.width * work.height);
    const premul = new Uint8Array(work.width * work.height * 3);
    const featherBand = Math.round(work.width * EDGE_FEATHER);
    let index = 0;
    for await (const frame of decodeFrames(input.inputPath, info, work, signal)) {
      const k = index;
      index += 1;
      if (k < sources.first) {
        continue;
      }
      computeMatte(frame, plate, params, buffers, alpha, premul);
      featherFrameEdges(alpha, premul, work, featherBand);
      await store.put(k, stackFrame(premul, alpha, work.width, crop));
      if (k >= sources.last) {
        break;
      }
    }
    if (index <= sources.last) {
      throw new Error(`Hero clip ended at frame ${index}, before loop frame ${sources.last}`);
    }

    const scratch = { known: new Uint8Array(crop.width * crop.height), queue: new Int32Array(crop.width * crop.height) };
    encoder = startEncoder(encoderArgs(crop, sd, info.rate, mixes.length, partPaths.hd, partPaths.sd), signal);
    let poster: Buffer | null = null;
    for (const mix of mixes) {
      const encoded = toEncodedFrame(await composeFrame(mix, store), crop, scratch);
      poster ??= encoded;
      await encoder.write(encoded);
    }
    await encoder.finish();
    encoder = null;
    // Let Windows release ffmpeg handles before renaming .part → final.
    await delay(150);
    if (!poster) {
      throw new Error("Hero loop has no frames");
    }
    await writeFile(partPaths.poster, await posterWebp(poster, crop));

    await renameWhenFree(partPaths.hd, finalPaths.hd);
    await renameWhenFree(partPaths.sd, finalPaths.sd);
    await renameWhenFree(partPaths.poster, finalPaths.poster);
  } catch (error) {
    encoder?.abort();
    await delay(100);
    await Promise.all(Object.values(partPaths).map((part) => rmWhenFree(part)));
    throw error;
  } finally {
    await store.dispose();
  }

  return {
    src: publicUrlFor(input.outputDir, names.hd, "video"),
    mobileSrc: publicUrlFor(input.outputDir, names.sd, "video"),
    posterSrc: publicUrlFor(posterDir, names.poster, "poster"),
    width: crop.width,
    height: crop.height,
    fps: info.fps,
    frames: mixes.length,
    plan,
  };
}

/**
 * Renders the stacked-alpha hero set. Tries a studio cutout first; if the clip cannot be
 * keyed (timeout, encode crash, busy BG), falls back to an opaque stacked wrap.
 */
export function prerenderHeroVideo(input: PrerenderHeroInput): Promise<PrerenderHeroResult> {
  return enqueueJob(async () => {
    const cutoutSignal = input.signal
      ? AbortSignal.any([input.signal, AbortSignal.timeout(JOB_TIMEOUT_MS)])
      : AbortSignal.timeout(JOB_TIMEOUT_MS);
    try {
      return await prerenderOnce(input, cutoutSignal);
    } catch (error) {
      // Caller cancelled — do not invent a fallback render.
      if (input.signal?.aborted) {
        throw error;
      }
      const detail = error instanceof Error ? error.message : String(error);
      logger.warn({ detail }, "Hero cutout failed, using opaque wrap");
      const posterDir = input.posterDir ?? input.outputDir;
      // Give Windows time to release aborted-ffmpeg locks, then clear leftover .parts.
      await delay(500);
      await clearHeroPartFiles(input.outputDir, posterDir, input.basename);
      const fallbackSignal = input.signal
        ? AbortSignal.any([input.signal, AbortSignal.timeout(OPAQUE_FALLBACK_TIMEOUT_MS)])
        : AbortSignal.timeout(OPAQUE_FALLBACK_TIMEOUT_MS);
      try {
        return await prerenderOpaqueHero(input, fallbackSignal);
      } catch (fallbackError) {
        const fallbackDetail = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
        logger.warn({ detail: fallbackDetail }, "Hero opaque wrap failed");
        throw fallbackError;
      }
    }
  });
}
