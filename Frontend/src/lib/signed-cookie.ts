import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import type { z } from "zod";

import { getEnv } from "@/lib/env";

function sign(payload: string): string {
  return createHmac("sha256", getEnv().SESSION_SECRET).update(payload).digest("hex");
}

/** `base64url(json).hmac` — integrity-protected (not encrypted) client state. */
export function encodeSignedCookie(value: unknown): string {
  const payload = Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Verify and parse a signed cookie. Returns null for a missing, tampered or malformed value:
 * client-held state is untrusted, so an invalid cookie means "no state", by design.
 */
export function decodeSignedCookie<T>(raw: string | undefined, schema: z.ZodType<T>): T | null {
  const [payload, signature] = raw?.split(".") ?? [];
  if (!payload || !signature) {
    return null;
  }
  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

export const clientCookieOptions = (maxAgeSeconds: number) =>
  ({
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  }) as const;
