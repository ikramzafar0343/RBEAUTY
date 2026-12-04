import type { CSSProperties } from "react";

import { RibbonMarquee } from "@/components/brand/ribbon-marquee";
import { CmsImage } from "@/components/media/cms-image";
import { PillCta } from "@/components/motion/pill-cta";
import { brandName, heroCtaHref, heroCtaLabel, heroHeadline } from "@/constants/brand";
import type { StorefrontContent } from "@/constants/storefront";
import { HeroTransparentVideo } from "@/features/catalog/hero-transparent-video";
import { resolveHeroVideoSet } from "@/lib/hero-video";
import { isVideoSrc } from "@/lib/media-src";

function HeroBackdropMedia({ src, posterSrc }: { src: string; posterSrc: string }) {
  if (!src) {
    return null;
  }
  if (isVideoSrc(src)) {
    return (
      <video
        className="home-hero-backdrop-media"
        src={src}
        poster={posterSrc || undefined}
        muted
        playsInline
        loop
        autoPlay
        preload="metadata"
        aria-hidden="true"
      />
    );
  }
  return <CmsImage src={src} alt="" fill sizes="100vw" className="home-hero-backdrop-media" />;
}

export function HeroHome({ content }: { content: StorefrontContent }) {
  const title = content.heroHeadline || heroHeadline;
  const hero = resolveHeroVideoSet({
    src: content.heroVideoSrc,
    mobileSrc: content.heroVideoMobileSrc,
    posterSrc: content.heroVideoPosterSrc || content.heroProductSrc,
  });
  const backdropMode = content.heroBackdropMode;
  const backdropSrc = backdropMode === "color" ? "" : content.heroBackdropSrc.trim();
  const hasBackdropMedia = Boolean(backdropSrc);

  return (
    <section className="home-hero" aria-label={title}>
      <div className="home-hero-layout">
        <div className="home-hero-scroll">
          <div
            className="home-hero-panel"
            data-backdrop={backdropMode}
            data-backdrop-media={hasBackdropMedia ? "true" : undefined}
            style={
              {
                ["--hero-stage"]: content.heroStageColor,
                ["--tile-color"]: content.heroStageColor,
              } as CSSProperties
            }
          >
            {/* Scene scales on scroll; panel keeps stage fill so the ribbon join never gaps. */}
            <div className="home-hero-scene">
              {/* Preloader plate — GSAP scales this node; cover media rides along inside it. */}
              <div className="home-hero-backdrop-intro" aria-hidden="true">
                <HeroBackdropMedia src={backdropSrc} posterSrc={content.heroBackdropPosterSrc} />
                <span className="home-hero-backdrop-scrim" />
              </div>

              <div className="home-hero-entrance" aria-hidden="true">
                <span className="home-hero-decor home-hero-decor--ring" />
                <span className="home-hero-decor home-hero-decor--stroke" />
                <span className="home-hero-accent-dot" />
              </div>

              <div className="home-hero-intro-anchor" aria-hidden="true">
                <div className="home-hero-intro-motion">
                  <div className="home-hero-intro-mask">
                    <span className="home-hero-intro-type">{brandName}</span>
                  </div>
                </div>
              </div>

              <h1 className="home-hero-wordmark">
                <span className="home-hero-wordmark-scroll">
                  <span className="home-hero-wordmark-reveal">
                    <span className="home-hero-wordmark-line">{brandName}</span>
                  </span>
                </span>
              </h1>

              <HeroTransparentVideo
                key={hero.src || hero.posterSrc}
                src={hero.src}
                mobileSrc={hero.mobileSrc}
                posterSrc={hero.posterSrc}
              />

              <div className="home-hero-cta-wrap">
                <PillCta href={heroCtaHref} className="home-hero-cta">
                  {heroCtaLabel}
                </PillCta>
              </div>
            </div>
          </div>

          <RibbonMarquee tone="lime" pathId="heroRibbonPath" merged />
        </div>
      </div>
    </section>
  );
}
