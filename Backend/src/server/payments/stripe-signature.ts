import { createHmac, timingSafeEqual } from "node:crypto";

/** Stripe's default tolerance between the signed timestamp and now. */
export const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

/**
 * Verifies a `Stripe-Signature` header (`t=<unix>,v1=<hex>[,v1=...]`) over the raw request body:
 * HMAC-SHA256 of `<t>.<body>` with the endpoint's `whsec_` secret, compared in constant time.
 */
export function verifyStripeSignature(input: {
  rawBody: string;
  header: string | undefined;
  secret: string;
  nowSeconds?: number;
}): boolean {
  if (!input.header) {
    return false;
  }
  let timestamp: number | undefined;
  const signatures: string[] = [];
  for (const part of input.header.split(",")) {
    const [name, value] = part.split("=", 2);
    if (name === "t" && value && /^\d+$/.test(value)) {
      timestamp = Number(value);
    } else if (name === "v1" && value && /^[0-9a-f]{64}$/i.test(value)) {
      signatures.push(value.toLowerCase());
    }
  }
  if (timestamp === undefined || signatures.length === 0) {
    return false;
  }
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > STRIPE_SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }
  const expected = Buffer.from(
    createHmac("sha256", input.secret).update(`${timestamp}.${input.rawBody}`, "utf8").digest("hex"),
    "utf8",
  );
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, "utf8");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  });
}
