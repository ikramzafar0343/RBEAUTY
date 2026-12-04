import "server-only";

import { jsonResponse } from "@/lib/http/route-response";
import { checkUpload, maxUploadBytes, MULTIPART_OVERHEAD_BYTES, type UploadKind } from "@/lib/upload-policy";

export type AcceptedUpload = { readonly file: File; readonly mimeType: string; readonly form: FormData };

/**
 * Bound and validate a multipart upload before it is buffered: the declared Content-Length
 * must fit the per-kind cap, then the single `file` part is checked against the policy.
 * Returns a ready error `Response` when the request must be rejected.
 */
export async function readUpload(request: Request, kind: UploadKind): Promise<AcceptedUpload | Response> {
  const declared = Number(request.headers.get("content-length") ?? Number.NaN);
  if (!Number.isFinite(declared)) {
    return jsonResponse({ error: "Upload size is required." }, 411);
  }
  if (declared > maxUploadBytes(kind) + MULTIPART_OVERHEAD_BYTES) {
    return jsonResponse({ error: "That file is too large." }, 413);
  }
  if (!(request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    return jsonResponse({ error: "Send the file as multipart form data." }, 415);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: "The upload could not be read. Please try again." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonResponse({ error: "Choose a file first." }, 400);
  }
  const check = checkUpload(kind, file);
  if (!check.ok) {
    return jsonResponse({ error: check.error }, check.status);
  }
  return { file, mimeType: check.mimeType, form };
}
