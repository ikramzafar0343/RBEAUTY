import { AppError } from "@/lib/app-error";
import { hmacSign, sha256Hex, timingSafeHexEqual } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { consumeNonce } from "@/server/auth/nonce";

export type SignatureHeaders = {
  readonly timestamp: string;
  readonly nonce: string;
  readonly signature: string;
};

const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const SIGNATURE_PATTERN = /^[0-9a-fA-F]{64}$/;

/**
 * Cheap pre-check, run before the body is read: the signing headers are present, well formed
 * and the timestamp is inside the replay window.
 */
export function assertSignatureEnvelope(input: {
  timestampHeader: string | undefined;
  nonceHeader: string | undefined;
  signatureHeader: string | undefined;
}): SignatureHeaders {
  const timestamp = input.timestampHeader ?? "";
  const nonce = input.nonceHeader ?? "";
  const signature = input.signatureHeader ?? "";
  if (!timestamp || !nonce || !signature) {
    throw AppError.unauthenticated("HMAC headers required");
  }
  if (!NONCE_PATTERN.test(nonce) || !SIGNATURE_PATTERN.test(signature)) {
    throw AppError.unauthenticated("Malformed HMAC headers");
  }
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) {
    throw AppError.unauthenticated("Invalid timestamp");
  }
  if (Math.abs(Date.now() / 1000 - ts) > getEnv().HMAC_TIMESTAMP_WINDOW_SECONDS) {
    throw AppError.expired();
  }
  return { timestamp, nonce, signature };
}

/** Full verification over the body, then single-use nonce consumption (replay protection). */
export async function verifySignature(input: {
  method: string;
  path: string;
  headers: SignatureHeaders;
  rawBody: string;
}): Promise<void> {
  const expected = hmacSign({
    method: input.method,
    path: input.path,
    timestamp: input.headers.timestamp,
    nonce: input.headers.nonce,
    bodyHash: sha256Hex(input.rawBody),
    secret: getEnv().HMAC_SIGNING_SECRET,
  });
  if (!timingSafeHexEqual(expected, input.headers.signature.toLowerCase())) {
    throw AppError.unauthenticated("Invalid signature");
  }
  if (!(await consumeNonce(input.headers.nonce))) {
    throw AppError.replay();
  }
}
