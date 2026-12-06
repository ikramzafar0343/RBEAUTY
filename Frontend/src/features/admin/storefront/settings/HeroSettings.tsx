"use client";

import { ArrowDown, ArrowUp, FolderKanban, Plus, Trash2 } from "lucide-react";

import {
  HERO_BACKDROP_MODES,
  PRODUCT_CARD_COATS,
  type HeroBackdropMode,
} from "@/constants/storefront";
import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { Field, Select } from "@/features/admin/ui/Field";
import { cn } from "@/lib/cn";

import { HeroVideoField } from "../fields/HeroVideoField";
import { MediaField } from "../fields/MediaField";
import { ColorField, ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { moveItem, type SectionEditorProps } from "../model/editorState";
import { isVideoSrc } from "../model/finalize";

const BACKDROP_MODE_LABELS: Record<HeroBackdropMode, string> = {
  color: "Solid colour",
  image: "Image",
  video: "Video",
};

const BACKDROP_PRESETS = [
  { label: "Silver", color: PRODUCT_CARD_COATS[0] ?? "#d0d5d2" },
  { label: "Taupe", color: PRODUCT_CARD_COATS[1] ?? "#8e8a86" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#c5c9cc" },
];

export function HeroSettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Text">
        <TextAreaField
          label="Headline"
          value={content.heroHeadline}
          onChange={(value) => setContent("heroHeadline", value)}
          rows={2}
          maxLength={160}
        />
        <TextAreaField
          label="Supporting line"
          value={content.heroSupport}
          onChange={(value) => setContent("heroSupport", value)}
          rows={3}
          maxLength={400}
        />
      </SettingsGroup>
      <SettingsGroup
        title="Stage backdrop"
        description="Full-bleed layer behind the wordmark and cut-out. Pick a solid colour, a cover image, or a looping video."
      >
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backdrop type">
          {HERO_BACKDROP_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={cn(
                "h-8 rounded-[8px] border px-3 text-[13px] font-medium transition-colors",
                content.heroBackdropMode === mode
                  ? "border-(--a-primary) bg-(--a-primary) text-white"
                  : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg) hover:bg-(--a-hover)",
              )}
              aria-pressed={content.heroBackdropMode === mode}
              onClick={() => {
                setContent("heroBackdropMode", mode);
                if (mode === "color") {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "image" && content.heroBackdropSrc && isVideoSrc(content.heroBackdropSrc)) {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "video" && content.heroBackdropSrc && !isVideoSrc(content.heroBackdropSrc)) {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "image") {
                  if (content.heroBackdropMobileSrc && isVideoSrc(content.heroBackdropMobileSrc)) {
                    setContent("heroBackdropMobileSrc", "");
                    setContent("heroBackdropMobilePosterSrc", "");
                  } else {
                    setContent("heroBackdropMobilePosterSrc", "");
                  }
                } else if (mode === "video") {
                  if (content.heroBackdropMobileSrc && !isVideoSrc(content.heroBackdropMobileSrc)) {
                    setContent("heroBackdropMobileSrc", "");
                    setContent("heroBackdropMobilePosterSrc", "");
                  }
                }
              }}
            >
              {BACKDROP_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
        <ColorField
          label={content.heroBackdropMode === "color" ? "Stage colour" : "Fallback colour"}
          value={content.heroStageColor}
          presets={BACKDROP_PRESETS}
          onChange={(value) => setContent("heroStageColor", value)}
          hint={
            content.heroBackdropMode === "color"
              ? "Solid fill for the whole hero stage."
              : "Shows while the image or video loads, and if media fails."
          }
        />
        {content.heroBackdropMode === "image" ? (
          <>
            <MediaField
              label="Backdrop image"
              hint="Full-bleed cover photo. Use a wide landscape shot for best results."
              value={content.heroBackdropSrc}
              onChange={(src) => {
                setContent("heroBackdropSrc", src);
                setContent("heroBackdropPosterSrc", "");
                if (src) {
                  setContent("heroBackdropMode", "image");
                } else {
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
              showCutoutToggle={false}
            />
            <MediaField
              label="Mobile backdrop image"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.heroBackdropMobileSrc}
              onChange={(src) => {
                setContent("heroBackdropMobileSrc", src);
                setContent("heroBackdropMobilePosterSrc", "");
              }}
              fit="cover"
              showCutoutToggle={false}
            />
          </>
        ) : null}
        {content.heroBackdropMode === "video" ? (
          <>
            <MediaField
              label="Backdrop video"
              hint="Muted looping cover video (MP4, MOV or WEBM). Kept as-is — no cut-out."
              value={content.heroBackdropSrc}
              poster={content.heroBackdropPosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("heroBackdropSrc", src);
                setContent("heroBackdropPosterSrc", poster);
                if (src) {
                  setContent("heroBackdropMode", "video");
                } else {
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
            />
            <MediaField
              label="Mobile backdrop video"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.heroBackdropMobileSrc}
              poster={content.heroBackdropMobilePosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("heroBackdropMobileSrc", src);
                setContent("heroBackdropMobilePosterSrc", poster);
              }}
              fit="cover"
            />
          </>
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Subject">
        <HeroVideoField
          value={{
            src: content.heroVideoSrc,
            mobileSrc: content.heroVideoMobileSrc,
            posterSrc: content.heroVideoPosterSrc,
          }}
          stageColor={content.heroStageColor}
          onChange={(video) => {
            setContent("heroVideoSrc", video.src);
            setContent("heroVideoMobileSrc", video.mobileSrc);
            setContent("heroVideoPosterSrc", video.posterSrc);
          }}
        />
        <MediaField
          label="Hero product image"
          hint="Shown when there is no hero video, and while the video loads on slow connections."
          value={content.heroProductSrc}
          onChange={(src) => setContent("heroProductSrc", src)}
          fit="contain"
          defaultCutout
        />
        <TextField
          label="Image description (alt text)"
          value={content.heroProductAlt}
          onChange={(value) => setContent("heroProductAlt", value)}
          hint="Left empty, the headline is used."
        />
      </SettingsGroup>
    </>
  );
}

/** Homepage shop tiles are owned by Admin Collections — keep this panel as a pointer. */
export function CategorySettings(_props: SectionEditorProps) {
  return (
    <SettingsGroup description="Shop-by-Category tiles now come from Collections, the same list that powers product Organization and collection pages.">
      <div className="flex flex-col gap-3 rounded-[10px] border border-(--a-border) bg-(--a-muted-bg) px-4 py-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-8 items-center justify-center rounded-[8px] bg-(--a-surface) text-(--a-fg-2)">
            <FolderKanban aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-(--a-fg)">Manage tiles in Collections</p>
            <p className="mt-1 text-[12.5px] leading-snug text-(--a-fg-3)">
              Edit labels, tile images, card colours, sort order, and the “Show on homepage” toggle under Admin →
              Collections. Mega-menu marketing cards still live under Navigation.
            </p>
          </div>
        </div>
        <div>
          <ButtonLink href="/admin/categories" variant="secondary" size="sm">
            Open Collections
          </ButtonLink>
        </div>
      </div>
    </SettingsGroup>
  );
}

const MAX_BEST_SELLERS = 8;

function slotColor(colors: readonly string[], index: number): string {
  return colors[index] ?? PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] ?? "#d0d5d2";
}

export function BestSellerSettings({ document, setContent, productOptions }: SectionEditorProps) {
  const skus = document.content.bestSellerSkus;
  const colors = document.content.bestSellerColors;
  const known = new Set(productOptions.map((option) => option.sku.toUpperCase()));
  const slots = Math.max(skus.length, 1);

  return (
    <SettingsGroup description="Homepage Customer favorites now uses products marked Best seller (up to 3 newest). Optional SKUs here still tint card colours by slot; they are not required for a product to appear on home.">
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: slots }, (_, index) => {
          const sku = skus[index] ?? "";
          const label =
            productOptions.find((option) => option.sku.toUpperCase() === sku.toUpperCase())?.title ||
            sku ||
            `Product ${index + 1}`;
          return (
            <ItemPanel
              key={`best-seller-${index}-${sku || "empty"}`}
              title={label}
              defaultOpen={index === 0}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === 0 || skus.length === 0}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => moveItem(current, index, index - 1));
                      setContent("bestSellerColors", (current) => moveItem(current, index, index - 1));
                    }}
                  >
                    <ArrowUp aria-hidden="true" />
                    Move up
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index >= skus.length - 1}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => moveItem(current, index, index + 1));
                      setContent("bestSellerColors", (current) => moveItem(current, index, index + 1));
                    }}
                  >
                    <ArrowDown aria-hidden="true" />
                    Move down
                  </Button>
                  <Button
                    variant="dangerGhost"
                    size="sm"
                    disabled={skus.length === 0}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => current.filter((_, i) => i !== index));
                      setContent("bestSellerColors", (current) => current.filter((_, i) => i !== index));
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete
                  </Button>
                </>
              }
            >
              <Field label="Product" htmlFor={`best-seller-${index}`}>
                <Select
                  id={`best-seller-${index}`}
                  value={sku}
                  onChange={(event) =>
                    setContent("bestSellerSkus", (current) => {
                      const next = current.length > 0 ? [...current] : [""];
                      while (next.length <= index) {
                        next.push("");
                      }
                      next[index] = event.target.value;
                      return next;
                    })
                  }
                >
                  <option value="">Choose a product…</option>
                  {sku && !known.has(sku.toUpperCase()) ? <option value={sku}>{sku} (not found)</option> : null}
                  {productOptions.map((option) => (
                    <option key={option.sku} value={option.sku}>
                      {option.title} · {option.sku}
                    </option>
                  ))}
                </Select>
              </Field>
              <ColorField
                label="Card colour"
                value={slotColor(colors, index)}
                presets={BACKDROP_PRESETS}
                onChange={(color) =>
                  setContent("bestSellerColors", (current) => {
                    const next = Array.from({ length: Math.max(current.length, skus.length, index + 1) }, (_, i) =>
                      slotColor(current, i),
                    );
                    next[index] = color;
                    return next;
                  })
                }
              />
            </ItemPanel>
          );
        })}
      </div>
      {skus.length < MAX_BEST_SELLERS ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setContent("bestSellerSkus", (current) => [...current, ""]);
              setContent("bestSellerColors", (current) => [
                ...current,
                PRODUCT_CARD_COATS[current.length % PRODUCT_CARD_COATS.length] ?? "#d0d5d2",
              ]);
            }}
          >
            <Plus aria-hidden="true" />
            Add product
          </Button>
        </div>
      ) : null}
    </SettingsGroup>
  );
}
