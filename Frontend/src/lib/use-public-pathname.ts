"use client";

import { usePathname } from "next/navigation";

import { toPublicPath } from "@/lib/public-path";

/**
 * The path as the visitor sees it. Behind nginx (HTTPS) the locale rewrite in `proxy.ts` is
 * re-dispatched, so during server rendering `usePathname()` is `/en/admin/…` while the browser
 * says `/admin/…`; markup built from it then fails to hydrate (React error #418).
 */
export function usePublicPathname(): string {
  return toPublicPath(usePathname() ?? "/");
}
