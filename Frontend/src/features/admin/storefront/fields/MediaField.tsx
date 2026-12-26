"use client";

import { ImageOff, LoaderCircle, Trash2, Upload } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";

import { CmsImage } from "@/components/media/cms-image";
import { Button } from "@/features/admin/ui/Button";
import { notifyUploadFailure } from "@/features/admin/ui/notifyFailure";
import { cn } from "@/lib/cn";
import { asHexColorOrNull, readableTextOn } from "@/lib/hex-color";
import { toMediaUrl } from "@/lib/media-src";
import { uploadAdminMedia } from "@/lib/upload-client";

import { isVideoSrc } from "../model/finalize";

const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/avif";
const MEDIA_ACCEPT = `${IMAGE_ACCEPT},video/mp4,video/webm,video/quicktime`;

/**
 * Upload / replace / remove one storefront image (or short video when `allowVideo`). Files go
 * straight to the admin upload route; the field only stores the returned URL.
 */
export function MediaField({
  label,
  hint,
  value,
  poster,
  onChange,
  allowVideo = false,
  videoOnly = false,
  showCutoutToggle = true,
  removable = true,
  aspect = "aspect-[4/3]",
  fit = "cover",
  defaultCutout = false,
  frameColor,
}: {
  label: string;
  hint?: string | undefined;
  value: string;
  /** Cover frame shown for a video value. */
  poster?: string | undefined;
  onChange: (src: string, poster: string) => void;
  allowVideo?: boolean | undefined;
  /** When true with allowVideo, only video files are accepted. */
  videoOnly?: boolean | undefined;
  /** Hide the studio cut-out checkbox (full-bleed photos/videos). */
  showCutoutToggle?: boolean | undefined;
  removable?: boolean | undefined;
  aspect?: string | undefined;
  fit?: "cover" | "contain" | undefined;
  /** Product cut-outs (category tiles, hero product) default to background removal; photos don't. */
  defaultCutout?: boolean | undefined;
  /**
   * Backdrop fallback colour: the preview frame is filled with it, so admin sees what visitors
   * see while the media loads (or if it fails) and around letterboxed media.
   */
  frameColor?: string | undefined;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [cutout, setCutout] = useState(defaultCutout);
  const video = value !== "" && isVideoSrc(value);
  const frameFill = asHexColorOrNull(frameColor);
  const accept = videoOnly ? "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" : allowVideo ? MEDIA_ACCEPT : IMAGE_ACCEPT;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setUploading(true);
    const result = await uploadAdminMedia(file, { raw: !showCutoutToggle || !cutout });
    setUploading(false);
    if ("error" in result) {
      notifyUploadFailure(result);
      return;
    }
    onChange(result.url, result.posterUrl ?? "");
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13.5px] font-medium">{label}</p>
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-[10px] border border-(--a-border)",
          frameFill ? null : "bg-(--a-muted-bg)",
          aspect,
        )}
        style={frameFill ? { backgroundColor: frameFill } : undefined}
      >
        {value === "" ? (
          <span
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center gap-1 text-[12.5px]",
              frameFill ? "opacity-80" : "text-(--a-fg-3)",
            )}
            style={frameFill ? { color: readableTextOn(frameFill) } : undefined}
          >
            <ImageOff aria-hidden="true" className="size-5" />
            No {allowVideo ? "media" : "image"}
          </span>
        ) : video ? (
          <video
            src={toMediaUrl(value)}
            poster={poster || undefined}
            muted
            playsInline
            loop
            autoPlay
            className="absolute inset-0 size-full object-cover"
            aria-label={`${label} preview`}
          />
        ) : (
          <CmsImage
            src={value}
            alt=""
            fill
            sizes="320px"
            className={fit === "contain" ? "object-contain" : "object-cover"}
          />
        )}
        {uploading ? (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <LoaderCircle aria-label="Uploading" className="size-6 animate-spin text-(--a-primary)" />
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className={cn(
            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-(--a-border-strong) bg-(--a-surface) px-3 text-[13px] font-medium hover:bg-(--a-hover) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--a-primary)",
            uploading && "pointer-events-none opacity-60",
          )}
        >
          <Upload aria-hidden="true" className="size-3.5" />
          {value ? "Replace" : "Upload"}
          <input
            id={inputId}
            type="file"
            accept={accept}
            className="sr-only"
            disabled={uploading}
            aria-label={`Upload ${label}`}
            onChange={(event) => void onFile(event)}
          />
        </label>
        {removable && value ? (
          <Button variant="dangerGhost" size="sm" onClick={() => onChange("", "")} disabled={uploading}>
            <Trash2 aria-hidden="true" />
            Remove
          </Button>
        ) : null}
        {showCutoutToggle ? (
          <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] text-(--a-fg-2)">
            <input
              type="checkbox"
              checked={cutout}
              onChange={(event) => setCutout(event.target.checked)}
              className="size-3.5 accent-(--a-primary)"
            />
            Remove studio background
          </label>
        ) : null}
      </div>
      {hint ? <p className="text-[12.5px] leading-snug text-(--a-fg-3)">{hint}</p> : null}
    </div>
  );
}
