import { randomBytes } from "node:crypto";
import { type FileHandle, open, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { FrameMix } from "@/server/media/hero-loop";

/** The loop's matted source frames, in memory or (when large) in a temp file. */
export class FrameStore {
  private readonly memory = new Map<number, Buffer>();
  private readonly offsets = new Map<number, number>();
  private recent: Array<{ index: number; frame: Buffer }> = [];
  private file: FileHandle | null = null;
  private filePath: string | null = null;
  private size = 0;

  constructor(
    private readonly frameBytes: number,
    private readonly onDisk: boolean,
  ) {}

  async put(index: number, frame: Buffer): Promise<void> {
    if (!this.onDisk) {
      this.memory.set(index, frame);
      return;
    }
    if (!this.file) {
      this.filePath = path.join(os.tmpdir(), `rbeauty-hero-${process.pid}-${randomBytes(4).toString("hex")}.raw`);
      this.file = await open(this.filePath, "w+");
    }
    await this.file.write(frame, 0, frame.length, this.size);
    this.offsets.set(index, this.size);
    this.size += frame.length;
  }

  async get(index: number): Promise<Buffer> {
    const held = this.memory.get(index) ?? this.recent.find((entry) => entry.index === index)?.frame;
    if (held) {
      return held;
    }
    const offset = this.offsets.get(index);
    if (offset === undefined || !this.file) {
      throw new Error(`Hero source frame ${index} was not rendered`);
    }
    const frame = Buffer.allocUnsafe(this.frameBytes);
    await this.file.read(frame, 0, this.frameBytes, offset);
    this.recent = [{ index, frame }, ...this.recent].slice(0, 3);
    return frame;
  }

  async dispose(): Promise<void> {
    await this.file?.close();
    if (this.filePath) {
      await rm(this.filePath, { force: true });
    }
  }
}

/** Weighted mix of stacked frames. Linear mixing is exact for premultiplied colour + matte. */
export async function composeFrame(mix: FrameMix, store: FrameStore): Promise<Buffer> {
  const [head, second] = mix;
  if (!head) {
    throw new Error("Empty hero loop frame");
  }
  const a = await store.get(head.source);
  if (!second) {
    return a;
  }
  const b = await store.get(second.source);
  const out = Buffer.allocUnsafe(a.length);
  const wa = head.weight;
  const wb = second.weight;
  for (let i = 0; i < a.length; i += 1) {
    out[i] = Math.round((a[i] ?? 0) * wa + (b[i] ?? 0) * wb);
  }
  return out;
}
