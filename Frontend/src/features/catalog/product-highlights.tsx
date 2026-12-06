import type { ComponentType, CSSProperties } from "react";

import { IconBalance, IconLeather, IconShield, IconStitch } from "@/components/icons/icons";
import { BackdropCoverMedia } from "@/components/media/backdrop-cover-media";
import { CmsImage } from "@/components/media/cms-image";
import { ProgressCurve } from "@/components/motion/progress-curve";
import { brandName } from "@/constants/brand";
import type { StorefrontContent } from "@/constants/storefront";
import { HighlightRibbons } from "@/features/catalog/highlight-ribbons";

type IconProps = { className?: string | undefined };

const HIGHLIGHT_ICONS: Record<string, ComponentType<IconProps>> = {
  leather: IconLeather,
  stitch: IconStitch,
  balance: IconBalance,
  shield: IconShield,
};

function HighlightArrow({ corner }: { corner: "tl" | "tr" | "bl" | "br" }) {
  const shafts = {
    tl: "M10 12c28 6 56 18 92 36",
    tr: "M110 12C82 18 54 30 18 48",
    bl: "M10 44c28-6 56-18 92-36",
    br: "M110 44C82 38 54 26 18 8",
  } as const;
  const heads = {
    tl: "M84 28c8 8 14 16 18 20M80 50c10 0 18-1 22-2",
    tr: "M36 28c-8 8-14 16-18 20M40 50c-10 0-18-1-22-2",
    bl: "M84 28c8-8 14-16 18-20M80 6c10 0 18 1 22 2",
    br: "M36 28c-8-8-14-16-18-20M40 6c-10 0-18 1-22 2",
  } as const;

  return (
    <svg className="product-highlights-arrow-svg" viewBox="0 0 120 56" fill="none" aria-hidden="true">
      <path d={shafts[corner]} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d={heads[corner]} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Hand-drawn flourish that sits under the section heading. */
function HighlightSquiggle() {
  return (
    <svg className="product-highlights-squiggle" viewBox="0 0 148 34" fill="none" aria-hidden="true">
      <path
        d="M7 21c13-13 32-16 42-7 8 7-1 15-9 11-8-4 3-15 19-15 15 0 23 8 32 12 6 3 13 3 19-3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M28 27c12-6 27-8 40-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

function HighlightBotanical({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 260 200" fill="none" aria-hidden="true">
      <path
        d="M28 168c32-64 82-96 138-54 24 18 42 12 64-16"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path d="M78 118c20-34 52-42 84-10" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" />
    </svg>
  );
}

/** Relative luminance so solid dark stages can flip copy to light. */
function isDarkHex(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) {
    return false;
  }
  const value = match[1];
  const r = Number.parseInt(value.slice(0, 2), 16) / 255;
  const g = Number.parseInt(value.slice(2, 4), 16) / 255;
  const b = Number.parseInt(value.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  const luminance = 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
  return luminance < 0.45;
}

export function ProductHighlights({ content }: { content: StorefrontContent }) {
  const image = content.productHighlightsImage;
  const mark = content.productHighlightsMark.trim();
  const lead = content.productHighlightsLead.trim();
  const alt = content.productHighlightsAlt.trim() || `${brandName} highlight`;
  const cards = content.productHighlightsCards;
  const backdropMode = content.productHighlightsBackdropMode;
  const backdropSrc = backdropMode === "color" ? "" : content.productHighlightsBackdropSrc.trim();
  const hasBackdropMedia = Boolean(backdropSrc);
  const stageColor = content.productHighlightsStageColor || "#ffffff";
  const onDarkStage = !hasBackdropMedia && isDarkHex(stageColor);

  return (
    <section
      className="product-highlights"
      id="why-rbeauty"
      aria-labelledby="product-highlights-title"
      data-backdrop={backdropMode}
      data-backdrop-media={hasBackdropMedia ? "true" : undefined}
      data-stage-tone={onDarkStage ? "dark" : "light"}
      style={{ ["--why-stage"]: stageColor } as CSSProperties}
    >
      {hasBackdropMedia ? (
        <div className="product-highlights-backdrop" aria-hidden="true">
          <BackdropCoverMedia
            src={backdropSrc}
            mobileSrc={content.productHighlightsBackdropMobileSrc}
            posterSrc={content.productHighlightsBackdropPosterSrc}
            mobilePosterSrc={content.productHighlightsBackdropMobilePosterSrc}
            className="product-highlights-backdrop-media"
          />
          <span className="product-highlights-backdrop-scrim" />
        </div>
      ) : null}
      <ProgressCurve from="white" to="cream" toColor={stageColor} />
      <HighlightBotanical className="product-highlights-vine" />
      <div className="product-highlights-inner">
        <h2 id="product-highlights-title" className="product-highlights-title">
          Why {brandName}?{mark ? <> <span className="section-mark">{mark}</span></> : null}
        </h2>
        <HighlightSquiggle />
        {lead ? <p className="product-highlights-lead">{lead}</p> : null}
        <div className="product-highlights-board">
          <HighlightRibbons />
          <div className="product-highlights-stage">
            <span className="product-highlights-glow" aria-hidden="true" />
            <div className="product-highlights-product">
              {image ? (
                <CmsImage
                  src={image}
                  alt={alt}
                  width={420}
                  height={880}
                  sizes="(max-width: 480px) 48vw, (max-width: 899px) 42vw, 34rem"
                  className="product-highlights-cutout"
                />
              ) : null}
            </div>
          </div>
          {cards.map((item) => {
            const Icon = HIGHLIGHT_ICONS[item.icon] ?? IconLeather;
            return (
              <article key={item.id} className={`product-highlights-card product-highlights-card--${item.corner}`}>
                <span className="product-highlights-icon">
                  <Icon />
                </span>
                <h3 className="product-highlights-name">{item.title}</h3>
                <p className="product-highlights-copy">{item.description}</p>
                <span className="product-highlights-arrow">
                  <HighlightArrow corner={item.corner} />
                </span>
              </article>
            );
          })}
        </div>
      </div>
      <ProgressCurve from="cream" to="white" fromColor={stageColor} />
    </section>
  );
}
