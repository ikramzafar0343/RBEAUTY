/**
 * Remote hosts the Next image optimizer may fetch from (HTTPS only, public hosts only).
 * Uploaded media is served same-origin (`/uploads/*` → `/media/*` route), so no private or
 * localhost origins are ever listed. `CmsImage` should derive its optimizable-host check from this list.
 */
export const REMOTE_IMAGE_HOSTS: readonly string[] = [
  "rbeautyusa.com",
  "www.rbeautyusa.com",
  "rbeauty.store",
  "www.rbeauty.store",
];
