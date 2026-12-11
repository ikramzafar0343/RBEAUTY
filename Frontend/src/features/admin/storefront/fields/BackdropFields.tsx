"use client";

import { HERO_BACKDROP_MODES, type HeroBackdropMode } from "@/constants/storefront";
import { cn } from "@/lib/cn";

import type { ContentUpdater, StorefrontDocument } from "../model/editorState";
import { isVideoSrc } from "../model/finalize";
import { MediaField } from "./MediaField";
import { ColorField } from "./TextFields";

/** Sections whose content carries the `<prefix>Backdrop*` + `<prefix>StageColor` field set. */
export type BackdropPrefix = "hero" | "productHighlights";

export type BackdropCopy = {
  /** Label of the colour field in solid-colour mode ("Stage colour", "Section colour"). */
  colorLabel: string;
  /** Hint of the colour field in solid-colour mode. */
  colorHint: string;
  imageHint: string;
  presets: ReadonlyArray<{ label: string; color: string }>;
};

const MODE_LABELS: Record<HeroBackdropMode, string> = {
  color: "Solid colour",
  image: "Image",
  video: "Video",
};

const MOBILE_HINT = "Optional. Phones (≤767px). Left empty, desktop media is used.";
const VIDEO_HINT = "Muted looping cover video (MP4, MOV or WEBM). Kept as-is — no cut-out.";

/**
 * Backdrop type switch, colour (solid fill or fallback) and the desktop/mobile media fields.
 * In image/video mode every media frame is filled with the fallback colour, matching what
 * visitors see while the media loads or if it fails.
 */
export function BackdropFields({
  prefix,
  document,
  setContent,
  copy,
}: {
  prefix: BackdropPrefix;
  document: StorefrontDocument;
  setContent: ContentUpdater;
  copy: BackdropCopy;
}) {
  const content = document.content;
  const mode = content[`${prefix}BackdropMode`];
  const src = content[`${prefix}BackdropSrc`];
  const mobileSrc = content[`${prefix}BackdropMobileSrc`];
  const stageColor = content[`${prefix}StageColor`];

  const clearMobile = () => {
    setContent(`${prefix}BackdropMobileSrc`, "");
    setContent(`${prefix}BackdropMobilePosterSrc`, "");
  };
  const clearAll = () => {
    setContent(`${prefix}BackdropSrc`, "");
    setContent(`${prefix}BackdropPosterSrc`, "");
    clearMobile();
  };

  const selectMode = (next: HeroBackdropMode) => {
    setContent(`${prefix}BackdropMode`, next);
    if (next === "color") {
      clearAll();
    } else if (next === "image") {
      if (src && isVideoSrc(src)) {
        clearAll();
      } else if (mobileSrc && isVideoSrc(mobileSrc)) {
        clearMobile();
      } else {
        setContent(`${prefix}BackdropMobilePosterSrc`, "");
      }
    } else if (src && !isVideoSrc(src)) {
      clearAll();
    } else if (mobileSrc && !isVideoSrc(mobileSrc)) {
      clearMobile();
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backdrop type">
        {HERO_BACKDROP_MODES.map((option) => (
          <button
            key={option}
            type="button"
            className={cn(
              "h-8 rounded-[8px] border px-3 text-[13px] font-medium transition-colors",
              mode === option
                ? "border-(--a-primary) bg-(--a-primary) text-white"
                : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg) hover:bg-(--a-hover)",
            )}
            aria-pressed={mode === option}
            onClick={() => selectMode(option)}
          >
            {MODE_LABELS[option]}
          </button>
        ))}
      </div>
      <ColorField
        label={mode === "color" ? copy.colorLabel : "Fallback colour"}
        value={stageColor}
        presets={copy.presets}
        onChange={(value) => setContent(`${prefix}StageColor`, value)}
        hint={mode === "color" ? copy.colorHint : "Fills the media frame while the image or video loads, and if media fails."}
      />
      {mode === "image" ? (
        <>
          <MediaField
            label="Backdrop image"
            hint={copy.imageHint}
            value={src}
            frameColor={stageColor}
            onChange={(next) => {
              setContent(`${prefix}BackdropSrc`, next);
              setContent(`${prefix}BackdropPosterSrc`, "");
              if (next) {
                setContent(`${prefix}BackdropMode`, "image");
              } else {
                clearMobile();
              }
            }}
            fit="cover"
            showCutoutToggle={false}
          />
          <MediaField
            label="Mobile backdrop image"
            hint={MOBILE_HINT}
            value={mobileSrc}
            frameColor={stageColor}
            onChange={(next) => {
              setContent(`${prefix}BackdropMobileSrc`, next);
              setContent(`${prefix}BackdropMobilePosterSrc`, "");
            }}
            fit="cover"
            showCutoutToggle={false}
          />
        </>
      ) : null}
      {mode === "video" ? (
        <>
          <MediaField
            label="Backdrop video"
            hint={VIDEO_HINT}
            value={src}
            poster={content[`${prefix}BackdropPosterSrc`]}
            frameColor={stageColor}
            allowVideo
            videoOnly
            showCutoutToggle={false}
            onChange={(next, poster) => {
              setContent(`${prefix}BackdropSrc`, next);
              setContent(`${prefix}BackdropPosterSrc`, poster);
              if (next) {
                setContent(`${prefix}BackdropMode`, "video");
              } else {
                clearMobile();
              }
            }}
            fit="cover"
          />
          <MediaField
            label="Mobile backdrop video"
            hint={MOBILE_HINT}
            value={mobileSrc}
            poster={content[`${prefix}BackdropMobilePosterSrc`]}
            frameColor={stageColor}
            allowVideo
            videoOnly
            showCutoutToggle={false}
            onChange={(next, poster) => {
              setContent(`${prefix}BackdropMobileSrc`, next);
              setContent(`${prefix}BackdropMobilePosterSrc`, poster);
            }}
            fit="cover"
          />
        </>
      ) : null}
    </>
  );
}
