/**
 * Request-body ceilings for the upload contracts. Files travel as base64 inside JSON, so a
 * file of N bytes needs ceil(N / 3) * 4 bytes plus a small envelope.
 */
const JSON_ENVELOPE_BYTES = 64 * 1024;

export function base64JsonBodyBytes(fileBytes: number): number {
  return Math.ceil(fileBytes / 3) * 4 + JSON_ENVELOPE_BYTES;
}

/** Hard ceiling for UPLOAD_MAX_FILE_SIZE (admin images/videos). */
export const ADMIN_UPLOAD_MAX_FILE_BYTES = 40 * 1024 * 1024;
/** Customer logo on the custom-order form. */
export const CUSTOM_LOGO_MAX_FILE_BYTES = 2_000_000;

export const ADMIN_UPLOAD_BODY_BYTES = base64JsonBodyBytes(ADMIN_UPLOAD_MAX_FILE_BYTES);
export const CUSTOM_LOGO_BODY_BYTES = base64JsonBodyBytes(CUSTOM_LOGO_MAX_FILE_BYTES);
