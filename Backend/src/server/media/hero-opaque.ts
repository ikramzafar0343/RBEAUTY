import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import sharp from "sharp";

import { ffmpegBinary, runMediaTool } from "@/server/media/ffmpeg-bin";
import { HD_CRF, SD_CRF } from "@/server/media/hero-encoder";
import { clearHeroPartFiles, publicUrlFor, renameWhenFree, rmWhenFree } from "@/server/media/hero-files";
import { HERO_ALPHA_SUFFIX, type PrerenderHeroInput, type PrerenderHeroResult } from "@/server/media/hero-names";
import { ANALYSIS_SECONDS, even, MAX_FPS, probeSource, SD_SCALE, workingSize } from "@/server/media/hero-source";

/**
 * Fast path for clips that cannot be keyed (busy rooms, fashion footage, etc.):
 * wrap the video as stacked-alpha with a solid opaque matte so the storefront player
 * still accepts it. The subject is not cut out — the frame plays as a rectangle.
 */
export async function prerenderOpaqueHero(input: PrerenderHeroInput, signal: AbortSignal): Promise<PrerenderHeroResult> {
  const info = await probeSource(input.inputPath, signal);
  const work = workingSize(info);
  const sdHeight = even(work.height * SD_SCALE);
  const sd = { width: even((work.width * sdHeight) / work.height), height: sdHeight };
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
  // Distinct temp names (must end in .mp4/.webp — ffmpeg refuses bare ".part" mux targets).
  const stamp = randomBytes(4).toString("hex");
  const partPaths = {
    hd: path.join(input.outputDir, `${input.basename}.fb-${stamp}-hd.tmp.mp4`),
    sd: path.join(input.outputDir, `${input.basename}.fb-${stamp}-sd.tmp.mp4`),
    poster: path.join(posterDir, `${input.basename}.fb-${stamp}-poster.tmp.webp`),
  };

  const fps = Math.min(info.fps, MAX_FPS);
  const graph = [
    `[0:v]fps=${fps},scale=${work.width}:${work.height}:flags=lanczos,format=yuv420p,setsar=1,split=2[c][m]`,
    `[m]geq=lum=255:cb=128:cr=128[a]`,
    `[c][a]vstack=inputs=2,split=2[hd][sdin]`,
    `[sdin]scale=${sd.width}:${sd.height * 2}:flags=lanczos[sd]`,
  ].join(";");

  try {
    await runMediaTool(
      ffmpegBinary(),
      [
        "-y", "-v", "error", "-nostdin",
        "-i", input.inputPath,
        "-t", String(ANALYSIS_SECONDS),
        "-an", "-sn", "-dn",
        "-filter_complex", graph,
        "-map", "[hd]",
        "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", "-crf", String(HD_CRF),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-f", "mp4",
        partPaths.hd,
        "-map", "[sd]",
        "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", "-crf", String(SD_CRF),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-f", "mp4",
        partPaths.sd,
      ],
      { label: "hero-opaque-encode", signal },
    );

    const posterPng = `${partPaths.poster}.png`;
    await runMediaTool(
      ffmpegBinary(),
      [
        "-y", "-v", "error", "-nostdin",
        "-i", partPaths.hd,
        "-vframes", "1",
        "-vf", `crop=${work.width}:${work.height}:0:0`,
        posterPng,
      ],
      { label: "hero-opaque-poster", signal },
    );
    try {
      const buf = await readFile(posterPng);
      await writeFile(partPaths.poster, await sharp(buf).webp({ quality: 86, effort: 4 }).toBuffer());
    } finally {
      await rmWhenFree(posterPng);
    }

    await delay(150);
    await clearHeroPartFiles(input.outputDir, posterDir, input.basename);
    await renameWhenFree(partPaths.hd, finalPaths.hd);
    await renameWhenFree(partPaths.sd, finalPaths.sd);
    await renameWhenFree(partPaths.poster, finalPaths.poster);
  } catch (error) {
    await delay(80);
    await Promise.all(Object.values(partPaths).map((part) => rmWhenFree(part)));
    await rmWhenFree(`${partPaths.poster}.png`);
    throw error;
  }

  return {
    src: publicUrlFor(input.outputDir, names.hd, "video"),
    mobileSrc: publicUrlFor(input.outputDir, names.sd, "video"),
    posterSrc: publicUrlFor(posterDir, names.poster, "poster"),
    width: work.width,
    height: work.height,
    fps,
    frames: Math.max(1, Math.round(fps * ANALYSIS_SECONDS)),
    plan: { kind: "cut", start: 0, end: Math.max(1, Math.round(fps * ANALYSIS_SECONDS)), crossfade: 0 },
  };
}
