"use client";

import { useId } from "react";

import {
  HERO_BACKDROP_MODES,
  PRODUCT_CARD_COATS,
  PRODUCT_HIGHLIGHT_ICONS,
  type HeroBackdropMode,
} from "@/constants/storefront";
import { Field, Select } from "@/features/admin/ui/Field";
import { cn } from "@/lib/cn";

import { MediaField } from "../fields/MediaField";
import { ColorField, ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { replaceAt, type SectionEditorProps } from "../model/editorState";
import { isVideoSrc } from "../model/finalize";

const BACKDROP_MODE_LABELS: Record<HeroBackdropMode, string> = {
  color: "Solid colour",
  image: "Image",
  video: "Video",
};

const WHY_BACKDROP_PRESETS = [
  { label: "White", color: "#ffffff" },
  { label: "Soft grey", color: PRODUCT_CARD_COATS[0] ?? "#d0d5d2" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#c5c9cc" },
  { label: "Matte black", color: "#111111" },
];

const FEATURE_ICONS = [
  { value: "stitch", label: "Stitch" },
  { value: "leather", label: "Fabric" },
  { value: "shield", label: "Shield" },
  { value: "truck", label: "Delivery" },
];

const HIGHLIGHT_ICON_LABELS: Record<string, string> = {
  leather: "Leather",
  stitch: "Stitch",
  balance: "Balance",
  shield: "Shield",
};

const CORNER_LABELS: Record<string, string> = {
  tl: "Top left",
  tr: "Top right",
  bl: "Bottom left",
  br: "Bottom right",
};

export function WhyRbeautySettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  const cards = content.productHighlightsCards;
  const features = content.features;

  return (
    <>
      <SettingsGroup
        title="Section backdrop"
        description="Full-bleed layer behind the Why RBEAUTY copy and cards. Pick a solid colour, a cover image, or a looping video."
      >
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backdrop type">
          {HERO_BACKDROP_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={cn(
                "h-8 rounded-[8px] border px-3 text-[13px] font-medium transition-colors",
                content.productHighlightsBackdropMode === mode
                  ? "border-(--a-primary) bg-(--a-primary) text-white"
                  : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg) hover:bg-(--a-hover)",
              )}
              aria-pressed={content.productHighlightsBackdropMode === mode}
              onClick={() => {
                setContent("productHighlightsBackdropMode", mode);
                if (mode === "color") {
                  setContent("productHighlightsBackdropSrc", "");
                  setContent("productHighlightsBackdropPosterSrc", "");
                  setContent("productHighlightsBackdropMobileSrc", "");
                  setContent("productHighlightsBackdropMobilePosterSrc", "");
                } else if (
                  mode === "image" &&
                  content.productHighlightsBackdropSrc &&
                  isVideoSrc(content.productHighlightsBackdropSrc)
                ) {
                  setContent("productHighlightsBackdropSrc", "");
                  setContent("productHighlightsBackdropPosterSrc", "");
                  setContent("productHighlightsBackdropMobileSrc", "");
                  setContent("productHighlightsBackdropMobilePosterSrc", "");
                } else if (
                  mode === "video" &&
                  content.productHighlightsBackdropSrc &&
                  !isVideoSrc(content.productHighlightsBackdropSrc)
                ) {
                  setContent("productHighlightsBackdropSrc", "");
                  setContent("productHighlightsBackdropPosterSrc", "");
                  setContent("productHighlightsBackdropMobileSrc", "");
                  setContent("productHighlightsBackdropMobilePosterSrc", "");
                } else if (mode === "image") {
                  if (
                    content.productHighlightsBackdropMobileSrc &&
                    isVideoSrc(content.productHighlightsBackdropMobileSrc)
                  ) {
                    setContent("productHighlightsBackdropMobileSrc", "");
                    setContent("productHighlightsBackdropMobilePosterSrc", "");
                  } else {
                    setContent("productHighlightsBackdropMobilePosterSrc", "");
                  }
                } else if (mode === "video") {
                  if (
                    content.productHighlightsBackdropMobileSrc &&
                    !isVideoSrc(content.productHighlightsBackdropMobileSrc)
                  ) {
                    setContent("productHighlightsBackdropMobileSrc", "");
                    setContent("productHighlightsBackdropMobilePosterSrc", "");
                  }
                }
              }}
            >
              {BACKDROP_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
        <ColorField
          label={content.productHighlightsBackdropMode === "color" ? "Section colour" : "Fallback colour"}
          value={content.productHighlightsStageColor}
          presets={WHY_BACKDROP_PRESETS}
          onChange={(value) => setContent("productHighlightsStageColor", value)}
          hint={
            content.productHighlightsBackdropMode === "color"
              ? "Solid fill for the whole Why RBEAUTY section."
              : "Shows while the image or video loads, and if media fails."
          }
        />
        {content.productHighlightsBackdropMode === "image" ? (
          <>
            <MediaField
              label="Backdrop image"
              hint="Full-bleed cover photo behind the cards and centerpiece."
              value={content.productHighlightsBackdropSrc}
              onChange={(src) => {
                setContent("productHighlightsBackdropSrc", src);
                setContent("productHighlightsBackdropPosterSrc", "");
                if (src) {
                  setContent("productHighlightsBackdropMode", "image");
                } else {
                  setContent("productHighlightsBackdropMobileSrc", "");
                  setContent("productHighlightsBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
              showCutoutToggle={false}
            />
            <MediaField
              label="Mobile backdrop image"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.productHighlightsBackdropMobileSrc}
              onChange={(src) => {
                setContent("productHighlightsBackdropMobileSrc", src);
                setContent("productHighlightsBackdropMobilePosterSrc", "");
              }}
              fit="cover"
              showCutoutToggle={false}
            />
          </>
        ) : null}
        {content.productHighlightsBackdropMode === "video" ? (
          <>
            <MediaField
              label="Backdrop video"
              hint="Muted looping cover video (MP4, MOV or WEBM). Kept as-is — no cut-out."
              value={content.productHighlightsBackdropSrc}
              poster={content.productHighlightsBackdropPosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("productHighlightsBackdropSrc", src);
                setContent("productHighlightsBackdropPosterSrc", poster);
                if (src) {
                  setContent("productHighlightsBackdropMode", "video");
                } else {
                  setContent("productHighlightsBackdropMobileSrc", "");
                  setContent("productHighlightsBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
            />
            <MediaField
              label="Mobile backdrop video"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.productHighlightsBackdropMobileSrc}
              poster={content.productHighlightsBackdropMobilePosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("productHighlightsBackdropMobileSrc", src);
                setContent("productHighlightsBackdropMobilePosterSrc", poster);
              }}
              fit="cover"
            />
          </>
        ) : null}
      </SettingsGroup>

      <SettingsGroup
        title="Centerpiece"
        description="The tall photo in the middle of Why RBEAUTY. Clear it to hide the cut-out."
      >
        <MediaField
          label="Center photo"
          hint="Shown between the four highlight cards."
          value={content.productHighlightsImage}
          onChange={(src) => setContent("productHighlightsImage", src)}
          aspect="aspect-[4/5]"
          fit="contain"
          defaultCutout
        />
        <TextField
          label="Image description (alt text)"
          value={content.productHighlightsAlt}
          onChange={(value) => setContent("productHighlightsAlt", value)}
          maxLength={120}
        />
      </SettingsGroup>

      <SettingsGroup title="Copy">
        <TextField
          label="Accent line"
          hint='Appears after “Why RBEAUTY?”'
          value={content.productHighlightsMark}
          maxLength={120}
          onChange={(value) => setContent("productHighlightsMark", value)}
        />
        <TextAreaField
          label="Supporting line"
          value={content.productHighlightsLead}
          rows={3}
          maxLength={400}
          onChange={(value) => setContent("productHighlightsLead", value)}
        />
      </SettingsGroup>

      <SettingsGroup title="Highlight cards" description="Four fixed corners around the centerpiece.">
        <div className="flex flex-col gap-2.5">
          {cards.map((card, index) => (
            <ItemPanel
              key={card.id}
              title={card.title || CORNER_LABELS[card.corner] || `Card ${index + 1}`}
              defaultOpen={index === 0}
              meta={<span className="text-[12px] text-(--a-fg-3)">{CORNER_LABELS[card.corner]}</span>}
            >
              <TextField
                label="Title"
                value={card.title}
                maxLength={60}
                onChange={(title) =>
                  setContent("productHighlightsCards", (current) => replaceAt(current, index, { title }))
                }
              />
              <TextAreaField
                label="Description"
                value={card.description}
                rows={2}
                maxLength={240}
                onChange={(description) =>
                  setContent("productHighlightsCards", (current) => replaceAt(current, index, { description }))
                }
              />
              <HighlightIconSelect
                value={card.icon}
                onChange={(icon) =>
                  setContent("productHighlightsCards", (current) => replaceAt(current, index, { icon }))
                }
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>

      <SettingsGroup
        title="Trust strip"
        description="Shorter points in the band above this section (separate from the four corner cards)."
      >
        <div className="flex flex-col gap-2.5">
          {features.map((feature, index) => (
            <ItemPanel key={index} title={feature.title || `Point ${index + 1}`}>
              <TextField
                label="Title"
                value={feature.title}
                maxLength={60}
                onChange={(title) => setContent("features", (current) => replaceAt(current, index, { title }))}
              />
              <TextAreaField
                label="Description"
                value={feature.description}
                rows={2}
                maxLength={240}
                onChange={(description) =>
                  setContent("features", (current) => replaceAt(current, index, { description }))
                }
              />
              <FeatureIconSelect
                value={feature.icon}
                onChange={(icon) => setContent("features", (current) => replaceAt(current, index, { icon }))}
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
    </>
  );
}

function HighlightIconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field label="Icon" htmlFor={id}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {PRODUCT_HIGHLIGHT_ICONS.map((icon) => (
          <option key={icon} value={icon}>
            {HIGHLIGHT_ICON_LABELS[icon] ?? icon}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function FeatureIconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field label="Icon" htmlFor={id}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {FEATURE_ICONS.map((icon) => (
          <option key={icon.value} value={icon.value}>
            {icon.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function CustomiseSettings({ document, setContent }: SectionEditorProps) {
  const band = document.content.customTack;
  const set = (patch: Partial<typeof band>) => setContent("customTack", (current) => ({ ...current, ...patch }));
  return (
    <>
      <SettingsGroup title="Text">
        <TextField label="Title" value={band.title} maxLength={80} onChange={(title) => set({ title })} />
        <TextField
          label="Title accent"
          value={band.titleAccent}
          maxLength={80}
          hint="Second line, set in the accent style."
          onChange={(titleAccent) => set({ titleAccent })}
        />
        <TextAreaField label="Lead" value={band.lead} rows={3} maxLength={400} onChange={(lead) => set({ lead })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Button label" value={band.ctaLabel} maxLength={40} onChange={(ctaLabel) => set({ ctaLabel })} />
          <TextField label="Button link" value={band.ctaHref} maxLength={200} onChange={(ctaHref) => set({ ctaHref })} />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Photo">
        <MediaField
          label="Band photo"
          hint="Removing it restores the stock photo."
          value={band.image}
          onChange={(image) => set({ image })}
          aspect="aspect-[4/5]"
        />
      </SettingsGroup>
      <SettingsGroup title="Options">
        <div className="flex flex-col gap-2.5">
          {band.options.map((option, index) => (
            <ItemPanel key={option.id} title={option.title || `Option ${index + 1}`}>
              <TextField
                label="Title"
                value={option.title}
                maxLength={60}
                onChange={(title) => set({ options: replaceAt(band.options, index, { title }) })}
              />
              <TextAreaField
                label="Description"
                value={option.description}
                rows={2}
                maxLength={240}
                onChange={(description) => set({ options: replaceAt(band.options, index, { description }) })}
              />
              <TextField
                label="Link"
                value={option.href}
                maxLength={200}
                onChange={(href) => set({ options: replaceAt(band.options, index, { href }) })}
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
    </>
  );
}

export function BrandStorySettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Statement" description="Read as one sentence across three lines.">
        <TextAreaField label="Opening" value={content.brandStoryLead} rows={2} onChange={(v) => setContent("brandStoryLead", v)} />
        <TextAreaField label="Middle" value={content.brandStoryMid} rows={2} onChange={(v) => setContent("brandStoryMid", v)} />
        <TextAreaField label="Closing" value={content.brandStoryEnd} rows={2} onChange={(v) => setContent("brandStoryEnd", v)} />
      </SettingsGroup>
      <SettingsGroup title="Media" description="Solid photos or short clips — no transparent cut-outs.">
        <MediaField
          label="Left media"
          value={content.brandStoryPrimarySrc}
          onChange={(src) => setContent("brandStoryPrimarySrc", src)}
          aspect="aspect-[3/4]"
          fit="cover"
          allowVideo
          defaultCutout={false}
        />
        <MediaField
          label="Optional backup media"
          hint="Used only if left or right media is empty."
          value={content.brandStorySecondarySrc}
          onChange={(src) => setContent("brandStorySecondarySrc", src)}
          aspect="aspect-[3/4]"
          fit="cover"
          allowVideo
          defaultCutout={false}
        />
        <MediaField
          label="Right media"
          value={content.brandStoryPortraitSrc}
          onChange={(src) => setContent("brandStoryPortraitSrc", src)}
          aspect="aspect-[3/4]"
          fit="cover"
          allowVideo
          defaultCutout={false}
        />
      </SettingsGroup>
    </>
  );
}
