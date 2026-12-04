/**
 * Upload policy shared by the browser helper and the `/bff/*` upload route handlers.
 * The backend re-verifies content (decode + re-encode); these checks reject obvious
 * mistakes early and cap memory before anything is buffered.
 */

export const UPLOAD_KINDS = ["media", "hero-video", "custom-logo"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

export type MediaClass = "image" | "video";

const MB = 1024 * 1024;

export const UPLOAD_LIMITS: Readonly<Record<UploadKind, { readonly image: number; readonly video: number }>> = {
  media: { image: 5 * MB, video: 25 * MB },
  "hero-video": { image: 0, video: 25 * MB },
  "custom-logo": { image: 2 * MB, video: 0 },
};

/** Multipart framing overhead allowed on top of the file itself. */
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const IMAGE_TYPES: ReadonlyMap<string, string> = new Map([
  ["image/png", "image/png"],
  ["image/jpeg", "image/jpeg"],
  ["image/jpg", "image/jpeg"],
  ["image/webp", "image/webp"],
  ["image/avif", "image/avif"],
]);

const VIDEO_TYPES: ReadonlyMap<string, string> = new Map([
  ["video/mp4", "video/mp4"],
  ["video/webm", "video/webm"],
  ["video/quicktime", "video/quicktime"],
  ["video/x-quicktime", "video/quicktime"],
]);

const EXTENSION_TYPES: ReadonlyMap<string, string> = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".mov", "video/quicktime"],
]);

/** Normalised MIME type from the browser-reported type, falling back to the file extension. */
export function resolveUploadMimeType(file: { readonly type: string; readonly name: string }): string {
  const reported = file.type.toLowerCase();
  const known = IMAGE_TYPES.get(reported) ?? VIDEO_TYPES.get(reported);
  if (known) {
    return known;
  }
  const name = file.name.toLowerCase();
  const extension = name.slice(name.lastIndexOf("."));
  return EXTENSION_TYPES.get(extension) ?? "application/octet-stream";
}

export function mediaClassOf(mimeType: string): MediaClass | null {
  if (IMAGE_TYPES.has(mimeType)) {
    return "image";
  }
  if (VIDEO_TYPES.has(mimeType)) {
    return "video";
  }
  return null;
}

/** Largest file accepted for an upload kind (used to cap Content-Length before parsing). */
export function maxUploadBytes(kind: UploadKind): number {
  const limits = UPLOAD_LIMITS[kind];
  return Math.max(limits.image, limits.video);
}

export type UploadCheck =
  | { readonly ok: true; readonly mimeType: string; readonly mediaClass: MediaClass }
  | { readonly ok: false; readonly status: 400 | 413 | 415; readonly error: string };

function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / MB)} MB`;
}

/** Validate a file against the policy for `kind`. */
export function checkUpload(
  kind: UploadKind,
  file: { readonly type: string; readonly name: string; readonly size: number },
): UploadCheck {
  if (file.size < 1) {
    return { ok: false, status: 400, error: "Choose a file first." };
  }
  const mimeType = resolveUploadMimeType(file);
  const mediaClass = mediaClassOf(mimeType);
  const limit = mediaClass ? UPLOAD_LIMITS[kind][mediaClass] : 0;
  if (!mediaClass || limit === 0) {
    const accepted =
      kind === "hero-video" ? "MP4, MOV, or WEBM" : kind === "custom-logo" ? "PNG, JPG, or WEBP" : "PNG, JPG, WEBP, MP4, MOV, or WEBM";
    return { ok: false, status: 415, error: `Use ${accepted}.` };
  }
  if (file.size > limit) {
    return {
      ok: false,
      status: 413,
      error: `${mediaClass === "video" ? "Video" : "Image"} must be ${formatMegabytes(limit)} or smaller.`,
    };
  }
  return { ok: true, mimeType, mediaClass };
}
