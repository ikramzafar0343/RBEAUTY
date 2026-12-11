import "server-only";

import { jsonResponse } from "@/lib/http/route-response";
import { MULTIPART_OVERHEAD_BYTES } from "@/lib/upload-policy";

/** Chat files: JPG/PNG/WebP images or PDFs up to 10 MB (the backend re-checks and re-encodes). */
export const SUPPORT_FILE_MAX_BYTES = 10 * 1024 * 1024;
const TYPES: ReadonlyMap<string, string> = new Map([
  ["image/jpeg", "image/jpeg"],
  ["image/jpg", "image/jpeg"],
  ["image/png", "image/png"],
  ["image/webp", "image/webp"],
  ["application/pdf", "application/pdf"],
]);
const EXTENSIONS: ReadonlyMap<string, string> = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".pdf", "application/pdf"],
]);

export type SupportUpload = { fileName: string; mimeType: string; data: string };

export async function readSupportUpload(request: Request): Promise<SupportUpload | Response> {
  const declared = Number(request.headers.get("content-length") ?? Number.NaN);
  if (!Number.isFinite(declared)) {
    return jsonResponse({ error: "Upload size is required." }, 411);
  }
  if (declared > SUPPORT_FILE_MAX_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return jsonResponse({ error: "Files can be up to 10 MB." }, 413);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: "The file could not be read. Please try again." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return jsonResponse({ error: "Choose a file first." }, 400);
  }
  if (file.size > SUPPORT_FILE_MAX_BYTES) {
    return jsonResponse({ error: "Files can be up to 10 MB." }, 413);
  }
  const name = file.name.toLowerCase();
  const mimeType = TYPES.get(file.type.toLowerCase()) ?? EXTENSIONS.get(name.slice(name.lastIndexOf(".")));
  if (!mimeType) {
    return jsonResponse({ error: "Send a JPG, PNG or WebP photo, or a PDF." }, 415);
  }
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  return { fileName: file.name.slice(0, 200) || "attachment", mimeType, data };
}

/** Streams a chat file back with headers that stop it running as a page. */
export function supportFileResponse(file: { fileName: string; mimeType: string; data: string }, download: boolean): Response {
  const bytes = Buffer.from(file.data, "base64");
  const safeName = file.fileName.replace(/[^\w .()-]/g, "_");
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": file.mimeType === "application/pdf" ? "application/pdf" : "image/webp",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
