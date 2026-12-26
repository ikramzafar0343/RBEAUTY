/**
 * Browser helpers for the `/bff/*` upload Route Handlers. Each returns either the uploaded
 * URLs or a user-facing `error` — the same shape the old upload Server Actions returned, so
 * callers only swap the function they call.
 */
import { checkUpload, type UploadKind } from "@/lib/upload-policy";

/** `status`: HTTP status when the server answered. */
export type UploadFailure = { readonly error: string; readonly status?: number };

export type MediaUploadOutcome = { readonly url: string; readonly posterUrl?: string } | UploadFailure;
export type HeroVideoUploadOutcome =
  | { readonly src: string; readonly mobileSrc: string; readonly posterSrc: string }
  | UploadFailure;

const NETWORK_ERROR = "Upload failed — check your connection and try again.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringField(body: Record<string, unknown>, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isFailure(body: Record<string, unknown> | UploadFailure): body is UploadFailure {
  return "error" in body && typeof body.error === "string";
}

async function postUpload(endpoint: string, kind: UploadKind, file: File, extra: Record<string, string> = {}) {
  const check = checkUpload(kind, file);
  if (!check.ok) {
    return { error: check.error } satisfies UploadFailure;
  }
  const form = new FormData();
  form.set("file", file);
  for (const [key, value] of Object.entries(extra)) {
    form.set(key, value);
  }
  let response: Response;
  try {
    response = await fetch(endpoint, { method: "POST", body: form, credentials: "same-origin" });
  } catch {
    return { error: NETWORK_ERROR } satisfies UploadFailure;
  }
  const body: unknown = await response.json().catch(() => null);
  if (!isRecord(body)) {
    return { error: `Upload failed (HTTP ${response.status}).` } satisfies UploadFailure;
  }
  if (!response.ok) {
    return { error: stringField(body, "error") ?? `Upload failed (HTTP ${response.status}).`, status: response.status } satisfies UploadFailure;
  }
  return body;
}

/** Image or gallery video for product/CMS fields. `raw` skips the studio background cutout. */
export async function uploadAdminMedia(file: File, options: { raw?: boolean } = {}): Promise<MediaUploadOutcome> {
  const body = await postUpload("/bff/admin/upload?kind=media", "media", file, options.raw ? { raw: "1" } : {});
  if (isFailure(body)) {
    return body;
  }
  const url = stringField(body, "url");
  if (!url) {
    return { error: "Upload finished without a file URL." };
  }
  const posterUrl = stringField(body, "posterUrl");
  return posterUrl ? { url, posterUrl } : { url };
}

/** Homepage hero clip → stacked-alpha desktop/mobile renders + poster. Can take minutes. */
export async function uploadAdminHeroVideo(file: File): Promise<HeroVideoUploadOutcome> {
  const body = await postUpload("/bff/admin/upload?kind=hero-video", "hero-video", file);
  if (isFailure(body)) {
    return body;
  }
  const src = stringField(body, "src");
  const mobileSrc = stringField(body, "mobileSrc");
  const posterSrc = stringField(body, "posterSrc");
  if (!src || !mobileSrc || !posterSrc) {
    return { error: "Hero video processing finished without all renders." };
  }
  return { src, mobileSrc, posterSrc };
}

/** Shopper logo for a custom-size line item. */
export async function uploadCustomLogo(file: File): Promise<{ url?: string; error?: string }> {
  const body = await postUpload("/bff/custom-logo", "custom-logo", file);
  if ("error" in body && typeof body.error === "string") {
    return { error: body.error };
  }
  const url = stringField(body, "url");
  return url ? { url } : { error: "Upload finished without a file URL." };
}
