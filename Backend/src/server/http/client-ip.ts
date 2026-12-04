import { isIP } from "node:net";

/**
 * Client address for rate limiting and audit (team contract #1).
 *
 * nginx overwrites `X-Forwarded-For` with `$remote_addr`, and the Next BFF forwards only the
 * nginx-set `X-Real-IP` as `X-Forwarded-For`. The header is therefore trusted only when the
 * TCP peer is a proxy we run (loopback or a private network), and only its right-most entry
 * is used: anything to the left could have been supplied by the client.
 */
export function clientIp(remoteAddress: string | undefined, forwardedFor: string | undefined): string {
  const peer = normalizeIp(remoteAddress);
  if (!forwardedFor || !isTrustedProxy(peer)) {
    return peer;
  }
  const rightmost = forwardedFor.split(",").map((part) => part.trim()).filter(Boolean).at(-1);
  const candidate = normalizeIp(rightmost);
  return candidate === "unknown" ? peer : candidate;
}

export function normalizeIp(value: string | undefined): string {
  const trimmed = (value ?? "").trim().replace(/^::ffff:/i, "");
  return isIP(trimmed) ? trimmed.toLowerCase() : "unknown";
}

/** Loopback, RFC 1918, IPv6 unique-local and link-local peers (our nginx / Next containers). */
export function isTrustedProxy(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip.startsWith("127.")) {
    return true;
  }
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) {
    return true;
  }
  return /^f[cd][0-9a-f]{2}:/.test(ip) || ip.startsWith("fe80:");
}
