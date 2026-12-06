"use client";

import { useEffect, useState } from "react";

import { CmsImage } from "@/components/media/cms-image";
import {
  BACKDROP_MOBILE_MQ,
  resolveBackdropPoster,
  resolveBackdropSrc,
} from "@/lib/backdrop-media";
import { isVideoSrc } from "@/lib/media-src";
import { resolvePublicAssetSrc } from "@/lib/public-assets";

export type BackdropCoverMediaProps = {
  src: string;
  mobileSrc?: string;
  posterSrc?: string;
  mobilePosterSrc?: string;
  className: string;
};

/**
 * Full-bleed cover image or muted looping video, with optional phone media (≤767px).
 * Empty mobile fields fall back to the desktop asset.
 */
export function BackdropCoverMedia({
  src,
  mobileSrc = "",
  posterSrc = "",
  mobilePosterSrc = "",
  className,
}: BackdropCoverMediaProps) {
  const desktop = src.trim();
  const mobile = mobileSrc.trim();
  if (!desktop) {
    return null;
  }

  if (isVideoSrc(desktop)) {
    return (
      <BackdropCoverVideo
        src={desktop}
        mobileSrc={mobile}
        posterSrc={posterSrc}
        mobilePosterSrc={mobilePosterSrc}
        className={className}
      />
    );
  }

  const mobileImage = mobile && !isVideoSrc(mobile) ? resolvePublicAssetSrc(mobile) : "";
  if (!mobileImage) {
    return <CmsImage src={desktop} alt="" fill sizes="100vw" className={className} />;
  }

  return (
    <picture style={{ display: "contents" }}>
      <source media={BACKDROP_MOBILE_MQ} srcSet={mobileImage} />
      <CmsImage src={desktop} alt="" fill sizes="100vw" className={className} />
    </picture>
  );
}

function BackdropCoverVideo({
  src,
  mobileSrc,
  posterSrc,
  mobilePosterSrc,
  className,
}: {
  src: string;
  mobileSrc: string;
  posterSrc: string;
  mobilePosterSrc: string;
  className: string;
}) {
  const [activeSrc, setActiveSrc] = useState(src);

  useEffect(() => {
    const sync = () => setActiveSrc(resolveBackdropSrc(src, mobileSrc));
    sync();
    const mq = window.matchMedia(BACKDROP_MOBILE_MQ);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [src, mobileSrc]);

  const usingMobile = Boolean(mobileSrc.trim()) && activeSrc === mobileSrc.trim();
  const poster = resolveBackdropPoster(posterSrc, mobilePosterSrc, usingMobile);

  return (
    <video
      key={activeSrc}
      className={className}
      src={activeSrc}
      poster={poster || undefined}
      muted
      playsInline
      loop
      autoPlay
      preload="metadata"
      aria-hidden="true"
    />
  );
}
