import { spawn } from "node:child_process";
import { once } from "node:events";

import { ffmpegBinary } from "@/server/media/ffmpeg-bin";
import type { Size } from "@/server/media/hero-source";

export const HD_CRF = 23;
export const SD_CRF = 25;

export type Encoder = {
  write(frame: Buffer): Promise<void>;
  finish(): Promise<void>;
  abort(): void;
};

function abortError(signal: AbortSignal): Error {
  const reason = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const err = new Error(typeof reason === "string" && reason ? reason : "The operation was aborted");
  err.name = "AbortError";
  return err;
}

export function startEncoder(args: readonly string[], signal: AbortSignal): Encoder {
  const child = spawn(ffmpegBinary(), [...args], { windowsHide: true, stdio: ["pipe", "ignore", "pipe"], signal });
  let stderr = "";
  child.stderr.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString("utf8")).slice(-4_000);
  });
  const closed = new Promise<number | null>((resolve) => {
    child.once("error", () => resolve(null));
    child.once("close", resolve);
  });
  const failure = () => {
    if (signal.aborted) {
      return abortError(signal);
    }
    return new Error(`ffmpeg encode exited early: ${stderr.trim() || "no stderr"}`);
  };
  const stdin = child.stdin;
  stdin.on("error", () => undefined);
  return {
    async write(frame) {
      if (signal.aborted) {
        throw abortError(signal);
      }
      if (child.exitCode !== null || stdin.destroyed) {
        throw failure();
      }
      if (!stdin.write(frame)) {
        const early = closed.then(() => {
          throw failure();
        });
        early.catch(() => undefined);
        await Promise.race([once(stdin, "drain"), early]);
      }
    },
    async finish() {
      stdin.end();
      const code = await closed;
      if (signal.aborted) {
        throw abortError(signal);
      }
      if (code !== 0) {
        throw new Error(`ffmpeg encode exited ${code}: ${stderr.trim() || "no stderr"}`);
      }
    },
    abort() {
      child.kill("SIGKILL");
    },
  };
}

export function encoderArgs(color: Size, sd: Size, rate: string, gop: number, hdPath: string, sdPath: string): string[] {
  // Mobile halves are scaled separately so the filter never mixes colour and matte rows.
  const graph = [
    "[0:v]split=3[hd][c][a]",
    `[c]crop=${color.width}:${color.height}:0:0,scale=${sd.width}:${sd.height}:flags=lanczos[sc]`,
    `[a]crop=${color.width}:${color.height}:0:${color.height},scale=${sd.width}:${sd.height}:flags=lanczos[sa]`,
    "[sc][sa]vstack=inputs=2[sd]",
    "[hd]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[hdv]",
    "[sd]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[sdv]",
  ].join(";");
  const encode = (crf: number) => [
    "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-crf", String(crf),
    "-g", String(gop), "-rc-lookahead", "20",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-movflags", "+faststart", "-an", "-f", "mp4",
  ];
  return [
    "-v", "error", "-y",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${color.width}x${color.height * 2}`, "-r", rate, "-i", "pipe:0",
    "-filter_complex", graph,
    "-map", "[hdv]", ...encode(HD_CRF), hdPath,
    "-map", "[sdv]", ...encode(SD_CRF), sdPath,
  ];
}
