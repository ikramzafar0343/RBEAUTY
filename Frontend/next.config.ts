import path from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

import { REMOTE_IMAGE_HOSTS } from "./src/lib/image-hosts";

const directoryName = path.dirname(fileURLToPath(import.meta.url));

/** Retired catalogue sections → the full collection (permanent). */
const RETIRED_CATALOGUE_PATHS = [
  "/tack",
  "/tack/:path*",
  "/saddles",
  "/saddles/:path*",
  "/disciplines",
  "/disciplines/:path*",
  "/custom",
  "/custom/:path*",
];

/** Short sign-in links people type or bookmark; the account pages live under /account. */
const ACCOUNT_SHORTCUTS = [
  { source: "/login", destination: "/account/login" },
  { source: "/register", destination: "/account/login?mode=register" },
  { source: "/forgot-password", destination: "/account/forgot-password" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: directoryName,
  },
  images: {
    formats: ["image/webp"],
    // Keep optimizer cache short so replaced public/CMS rasters show up without a rebuild.
    minimumCacheTTL: 60,
    // Uploads are read same-origin through the `/media/[...file]` route; remote sources are HTTPS public hosts only.
    remotePatterns: REMOTE_IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  async headers() {
    return [
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=60, must-revalidate" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/about", destination: "/about-us", permanent: true },
      { source: "/collections/complete-sets", destination: "/collections/matching-pairs", permanent: true },
      ...RETIRED_CATALOGUE_PATHS.map((source) => ({ source, destination: "/collections/all", permanent: true })),
      ...ACCOUNT_SHORTCUTS.map((shortcut) => ({ ...shortcut, permanent: false })),
    ];
  },
  experimental: {
    serverActions: {
      // Server Actions carry form fields only; files go through the `/bff/*` upload Route Handlers.
      bodySizeLimit: "1mb",
    },
  },
};

export default nextConfig;
