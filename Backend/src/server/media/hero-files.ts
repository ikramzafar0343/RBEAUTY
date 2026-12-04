import { rename, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { HERO_ALPHA_SUFFIX } from "@/server/media/hero-names";

function isBusyFileError(error: unknown): boolean {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "EBUSY" || code === "EPERM" || code === "EACCES";
}

/** Windows often keeps ffmpeg output locked for a beat after the process exits. */
export async function renameWhenFree(from: string, to: string, attempts = 20): Promise<void> {
  let last: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      last = error;
      if (!isBusyFileError(error) || i === attempts - 1) {
        throw error;
      }
      await delay(100 + i * 80);
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

export async function rmWhenFree(target: string, attempts = 16): Promise<void> {
  for (let i = 0; i < attempts; i += 1) {
    try {
      await rm(target, { force: true });
      return;
    } catch (error) {
      if (!isBusyFileError(error) || i === attempts - 1) {
        return;
      }
      await delay(80 + i * 60);
    }
  }
}

/** Clear leftover .part outputs for a basename so a fallback encode is not blocked by locks. */
export async function clearHeroPartFiles(outputDir: string, posterDir: string, basename: string): Promise<void> {
  const targets = [
    path.join(outputDir, `${basename}${HERO_ALPHA_SUFFIX.hd}.part`),
    path.join(outputDir, `${basename}${HERO_ALPHA_SUFFIX.sd}.part`),
    path.join(posterDir, `${basename}${HERO_ALPHA_SUFFIX.poster}.part`),
    path.join(posterDir, `${basename}${HERO_ALPHA_SUFFIX.poster}.part.png`),
  ];
  await Promise.all(targets.map((target) => rmWhenFree(target)));
}

export function publicUrlFor(dir: string, filename: string, kind: "video" | "poster"): string {
  const normalized = path.resolve(dir).replace(/\\/g, "/").toLowerCase();
  if (normalized.includes("/uploads")) {
    return `/uploads/${filename}`;
  }
  return kind === "poster" ? `/assets/images/${filename}` : `/assets/videos/${filename}`;
}
