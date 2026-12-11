/** True when a storefront media path points at a video file. */
export function isVideoSrc(src: string): boolean {
  const path = String(src ?? "").trim().split(/[?#]/)[0]?.toLowerCase() ?? "";
  return path.endsWith(".mp4") || path.endsWith(".webm") || path.endsWith(".mov");
}

/**
 * Browser URL for a stored upload. `/uploads/<file>` is served through the app's `/media/<file>`
 * route (byte ranges for video, allowlisted types), so uploaded media works the same with or
 * without the nginx `/uploads/` location and right after an upload, without a rebuild.
 */
export function toMediaUrl(src: string): string {
  const trimmed = String(src ?? "").trim();
  const match = /^\/uploads\/([A-Za-z0-9._-]+)([?#].*)?$/.exec(trimmed);
  return match?.[1] ? `/media/${match[1]}${match[2] ?? ""}` : trimmed;
}
