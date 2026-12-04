import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import type { UploadKind } from "@/lib/upload-policy";

const mediaUploadSchema = z.object({ url: z.string().min(1), posterUrl: z.string().min(1).optional() });
const heroVideoUploadSchema = z.object({ src: z.string().min(1), mobileSrc: z.string(), posterSrc: z.string() });
const customLogoUploadSchema = z.object({ url: z.string().min(1) });

export type UploadResult = z.infer<typeof mediaUploadSchema>;
export type HeroVideoUploadResult = z.infer<typeof heroVideoUploadSchema>;

/** Per-kind upstream deadlines: video transcode and hero matting run far longer than ordinary writes. */
const UPLOAD_TIMEOUT_MS: Readonly<Record<UploadKind, number>> = {
  media: 60_000,
  "hero-video": 220_000,
  "custom-logo": 30_000,
};

type UploadPayload = { readonly mimeType: string; readonly data: string };

async function toPayload(file: File, mimeType: string): Promise<UploadPayload> {
  return { mimeType, data: Buffer.from(await file.arrayBuffer()).toString("base64") };
}

/** Upload an image or gallery video (`raw` skips the studio cutout for full-bleed CMS photos). */
export async function uploadMedia(file: File, mimeType: string, raw: boolean): Promise<UploadResult> {
  return apiRequest("POST", "/admin/uploads", {
    schema: mediaUploadSchema,
    body: { ...(await toPayload(file, mimeType)), ...(raw ? { raw: true } : {}) },
    timeoutMs: UPLOAD_TIMEOUT_MS.media,
  });
}

/** Hero clip → transparent stacked-alpha render (desktop + mobile + poster). */
export async function uploadHeroVideo(file: File, mimeType: string): Promise<HeroVideoUploadResult> {
  return apiRequest("POST", "/admin/uploads/hero-video", {
    schema: heroVideoUploadSchema,
    body: await toPayload(file, mimeType),
    timeoutMs: UPLOAD_TIMEOUT_MS["hero-video"],
  });
}

/** Shopper's custom-size logo (public, image only). */
export async function uploadCustomLogo(file: File, mimeType: string): Promise<{ url: string }> {
  return apiRequest("POST", "/shop/custom-logo", {
    schema: customLogoUploadSchema,
    body: await toPayload(file, mimeType),
    timeoutMs: UPLOAD_TIMEOUT_MS["custom-logo"],
  });
}
