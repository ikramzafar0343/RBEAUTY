import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { AppError } from "@/lib/app-error";
import { getEnv } from "@/lib/env";
import { decodeBase64Payload, reencodeToWebp, verifyImage } from "@/server/media/image-input";
import { ERROR_CODES } from "@/types/api";

/** Chat attachments: images re-encoded to WebP, PDFs checked by signature. Stored outside any public dir. */
export const SUPPORT_FILE_MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_MIME = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
] as const);

function directory(): string {
  return path.resolve(process.cwd(), getEnv().SUPPORT_FILES_DIR);
}

function unsupported(): AppError {
  return new AppError("Send a JPG, PNG, WebP image or a PDF.", 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
}

export type StoredSupportFile = { storageName: string; mimeType: string; sizeBytes: number; fileName: string };

/** Clean display name: no path, no control characters, keeps a sensible extension. */
function displayName(raw: string, mimeType: string): string {
  const base = path.basename(raw).replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 120) || "attachment";
  const stem = base.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  return `${stem}.${mimeType === "application/pdf" ? "pdf" : "webp"}`;
}

export async function storeSupportFile(input: { fileName: string; mimeType: string; data: string }): Promise<StoredSupportFile> {
  const bytes = decodeBase64Payload(input.data, SUPPORT_FILE_MAX_BYTES);
  let stored: Buffer;
  let mimeType: string;
  const format = IMAGE_MIME.get(input.mimeType as "image/jpeg");
  if (format) {
    await verifyImage(bytes, format, ["jpeg", "png", "webp"]);
    stored = (await reencodeToWebp(bytes, 2560)).buffer;
    mimeType = "image/webp";
  } else if (input.mimeType === "application/pdf") {
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw unsupported();
    }
    stored = bytes;
    mimeType = "application/pdf";
  } else {
    throw unsupported();
  }
  const storageName = `${randomUUID()}.${mimeType === "application/pdf" ? "pdf" : "webp"}`;
  await mkdir(directory(), { recursive: true });
  await writeFile(path.join(directory(), storageName), stored, { flag: "wx" });
  return { storageName, mimeType, sizeBytes: stored.length, fileName: displayName(input.fileName, mimeType) };
}

/** Whole file (≤10 MB) for the BFF, which streams it to the browser with safe headers. */
export async function readSupportFile(storageName: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.(webp|pdf)$/.test(storageName)) {
    throw AppError.notFound("Attachment not found");
  }
  try {
    return await readFile(path.join(directory(), storageName));
  } catch {
    throw AppError.notFound("Attachment file is missing");
  }
}

export async function attachmentPayload(row: { file_name: string; mime_type: string; storage_name: string }) {
  const bytes = await readSupportFile(row.storage_name);
  return { fileName: row.file_name, mimeType: row.mime_type, data: bytes.toString("base64") };
}
