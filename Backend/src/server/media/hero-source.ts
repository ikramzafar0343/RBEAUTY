import { spawn } from "node:child_process";

import { ffmpegBinary, ffprobeBinary, runMediaTool } from "@/server/media/ffmpeg-bin";
import { HeroVideoError } from "@/server/media/hero-names";

/** Only the opening seconds of an upload are cut out / encoded. */
export const ANALYSIS_SECONDS = 6;
const ANALYSIS_PIXELS = 40_000;
/** Desktop colour-half cap; stacked it stays inside H.264 level 4.2 (8704 macroblocks). */
const WORK_MAX_WIDTH = 1280;
const WORK_MAX_HEIGHT = 1080;
const WORK_MAX_PIXELS = 720_000;
export const SD_SCALE = 0.75;
export const MAX_FPS = 24;

export type Size = { width: number; height: number };
export type Rect = Size & { x: number; y: number };

export type SourceInfo = Size & {
  fps: number;
  /** Frame rate handed to the encoder, as ffprobe reports it (keeps 24000/1001 exact). */
  rate: string;
  rateFilter: string | null;
  colorMatrix: string;
  colorRange: string;
};

type ProbeStream = {
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  color_space?: string;
  color_range?: string;
  tags?: { rotate?: string };
  side_data_list?: Array<{ rotation?: number }>;
};

/** swscale names for the matrices ffprobe reports. */
const COLOR_MATRIX: Record<string, string> = {
  bt709: "bt709",
  smpte170m: "smpte170m",
  bt470bg: "bt470",
  bt2020nc: "bt2020",
  bt2020c: "bt2020",
  smpte240m: "smpte240m",
  fcc: "fcc",
};

export function even(value: number): number {
  return Math.max(2, 2 * Math.round(value / 2));
}

function parseRate(value: string | undefined): number {
  const match = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(value?.trim() ?? "");
  const rate = match ? Number(match[1]) / Number(match[2]) : Number(value);
  return Number.isFinite(rate) && rate > 0 && rate < 1000 ? rate : 0;
}

export async function probeSource(inputPath: string, signal: AbortSignal): Promise<SourceInfo> {
  const stdout = await runMediaTool(
    ffprobeBinary(),
    ["-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json", inputPath],
    { label: "ffprobe", signal, captureStdout: true },
  );
  let stream: ProbeStream | undefined;
  try {
    stream = (JSON.parse(stdout) as { streams?: ProbeStream[] }).streams?.[0];
  } catch {
    stream = undefined;
  }
  if (!stream?.width || !stream.height) {
    throw new HeroVideoError("That file has no readable video track.");
  }
  const rotation = Number(
    stream.side_data_list?.find((entry) => entry.rotation !== undefined)?.rotation ?? stream.tags?.rotate ?? 0,
  );
  const sideways = Math.abs(Math.round(rotation / 90)) % 2 === 1;
  const reported = parseRate(stream.avg_frame_rate) ? stream.avg_frame_rate : stream.r_frame_rate;
  const sourceFps = parseRate(reported) || 30;
  const capped = sourceFps > MAX_FPS + 0.5;
  return {
    width: sideways ? stream.height : stream.width,
    height: sideways ? stream.width : stream.height,
    fps: capped ? MAX_FPS : sourceFps,
    rate: capped ? String(MAX_FPS) : reported?.trim() || "30",
    rateFilter: capped ? `fps=${MAX_FPS}` : null,
    colorMatrix: COLOR_MATRIX[stream.color_space ?? ""] ?? "bt709",
    colorRange: stream.color_range === "pc" ? "pc" : "tv",
  };
}

export function workingSize(source: Size): Size {
  const scale = Math.min(
    1,
    WORK_MAX_WIDTH / source.width,
    WORK_MAX_HEIGHT / source.height,
    Math.sqrt(WORK_MAX_PIXELS / (source.width * source.height)),
  );
  return { width: even(source.width * scale), height: even(source.height * scale) };
}

export function analysisSize(work: Size): Size {
  const scale = Math.min(1, Math.sqrt(ANALYSIS_PIXELS / (work.width * work.height)));
  return { width: even(work.width * scale), height: even(work.height * scale) };
}

/** Decodes the opening of the clip as RGB frames of `size`, one Buffer per frame. */
export async function* decodeFrames(inputPath: string, info: SourceInfo, size: Size, signal: AbortSignal): AsyncGenerator<Buffer> {
  const scale = [
    `scale=${size.width}:${size.height}`,
    "flags=lanczos+accurate_rnd+full_chroma_int",
    `in_color_matrix=${info.colorMatrix}`,
    `in_range=${info.colorRange}`,
  ].join(":");
  const filter = info.rateFilter ? `${info.rateFilter},${scale}` : scale;
  const args = [
    "-v", "error", "-nostdin", "-i", inputPath, "-t", String(ANALYSIS_SECONDS),
    "-map", "0:v:0", "-an", "-sn", "-dn", "-fps_mode", "passthrough",
    "-vf", filter, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
  ];
  const child = spawn(ffmpegBinary(), args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], signal });
  let stderr = "";
  child.stderr.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString("utf8")).slice(-4_000);
  });
  let spawnError: Error | null = null;
  const closed = new Promise<number | null>((resolve) => {
    child.once("error", (error) => {
      spawnError = error;
      resolve(null);
    });
    child.once("close", resolve);
  });

  const frameBytes = size.width * size.height * 3;
  let frame = Buffer.allocUnsafe(frameBytes);
  let filled = 0;
  let exited = false;
  try {
    for await (const chunk of child.stdout as AsyncIterable<Buffer>) {
      let offset = 0;
      while (offset < chunk.length) {
        const take = Math.min(frameBytes - filled, chunk.length - offset);
        chunk.copy(frame, filled, offset, offset + take);
        filled += take;
        offset += take;
        if (filled === frameBytes) {
          yield frame;
          frame = Buffer.allocUnsafe(frameBytes);
          filled = 0;
        }
      }
    }
    const code = await closed;
    exited = true;
    signal.throwIfAborted();
    if (code !== 0) {
      const reason = stderr.trim() || (spawnError as Error | null)?.message || "no stderr";
      throw new Error(`ffmpeg decode exited ${code}: ${reason}`);
    }
  } finally {
    if (!exited) {
      child.kill("SIGKILL");
    }
  }
}
