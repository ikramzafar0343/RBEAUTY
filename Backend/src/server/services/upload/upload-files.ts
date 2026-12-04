import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { uploadDirectory } from "@/server/http/serve-upload";

/** Unique, unguessable stem for every stored upload; files are never overwritten. */
export function uploadStamp(prefix = ""): string {
  return `${prefix}${Date.now()}-${randomBytes(6).toString("hex")}`;
}

/** Absolute path inside UPLOAD_DIR for a generated (never user-supplied) file name. */
export async function uploadPath(name: string): Promise<string> {
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes("..")) {
    throw new Error(`Refusing unsafe upload file name: ${name}`);
  }
  const directory = uploadDirectory();
  await mkdir(directory, { recursive: true });
  return path.join(directory, name);
}

export async function storeUpload(name: string, bytes: Uint8Array): Promise<string> {
  await writeFile(await uploadPath(name), bytes, { flag: "wx" });
  return `/uploads/${name}`;
}
