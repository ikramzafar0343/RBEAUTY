import "server-only";

import { cookies } from "next/headers";

/** Live-chat visitor token: opaque, httpOnly, never readable by page scripts. The backend stores only its hash. */
const SUPPORT_COOKIE = "rbeautyChat";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 90;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export async function readSupportToken(): Promise<string | undefined> {
  const value = (await cookies()).get(SUPPORT_COOKIE)?.value;
  return value && TOKEN_PATTERN.test(value) ? value : undefined;
}

/** Route Handlers only (cookies cannot be written during render). */
export async function writeSupportToken(token: string | null | undefined): Promise<void> {
  if (!token || !TOKEN_PATTERN.test(token)) {
    return;
  }
  (await cookies()).set(SUPPORT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}
