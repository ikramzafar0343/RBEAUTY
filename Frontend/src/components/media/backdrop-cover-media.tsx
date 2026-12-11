"use client";

import { useEffect, useState } from "react";

import { CmsImage, isPlaceholderAsset } from "@/components/media/cms-image";
import {
  BACKDROP_MOBILE_MQ,
  resolveBackdropPoster,
  resolveBackdropSrc,
} from "@/lib/backdrop-media";
import { isVideoSrc, toMediaUrl } from "@/lib/media-src";
import { resolvePublicAssetSrc } from "@/lib/public-assets";

export type BackdropCoverMediaProps = {
  src: string;
  mobileSrc?: string;
  posterSrc?: string;
  mobilePosterSrc?: string;
  className: string;
  /** Above-the-fold (hero) media: preload the image/poster as the LCP candidate. */
  priority?: boolean;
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
  priority = false,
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
        priority={priority}
      />
    );
  }

  const mobileResolved = mobile && !isVideoSrc(mobile) ? resolvePublicAssetSrc(mobile) : "";
  const mobileImage = mobileResolved && !isPlaceholderAsset(mobileResolved) ? toMediaUrl(mobileResolved) : "";
  if (!mobileImage) {
    return <CmsImage src={desktop} alt="" fill sizes="100vw" preload={priority} className={className} />;
  }

  return (
    <picture style={{ display: "contents" }}>
      <source media={BACKDROP_MOBILE_MQ} srcSet={mobileImage} />
      <CmsImage src={desktop} alt="" fill sizes="100vw" preload={priority} className={className} />
    </picture>
  );
}

const REDUCED_MOTION_MQ = "(prefers-reduced-motion: reduce)";

/**
 * Cover video. The server renders only the poster; the browser then picks the desktop or phone
 * file once (no double download on phones) and the video fades in over the poster. With reduced
 * motion the poster stays and no video is loaded.
 */
function BackdropCoverVideo({
  src,
  mobileSrc,
  posterSrc,
  mobilePosterSrc,
  className,
  priority,
}: {
  src: string;
  mobileSrc: string;
  posterSrc: string;
  mobilePosterSrc: string;
  className: string;
  priority: boolean;
}) {
  const [activeSrc, setActiveSrc] = useState<string | null>(null);
  const [usingMobile, setUsingMobile] = useState(false);

  useEffect(() => {
    const viewport = window.matchMedia(BACKDROP_MOBILE_MQ);
    const motion = window.matchMedia(REDUCED_MOTION_MQ);
    const sync = () => {
      const next = resolveBackdropSrc(src, mobileSrc);
      setUsingMobile(Boolean(mobileSrc.trim()) && next === mobileSrc.trim());
      setActiveSrc(motion.matches ? null : next);
    };
    sync();
    viewport.addEventListener("change", sync);
    motion.addEventListener("change", sync);
    return () => {
      viewport.removeEventListener("change", sync);
      motion.removeEventListener("change", sync);
    };
  }, [src, mobileSrc]);

  const poster = resolveBackdropPoster(posterSrc, mobilePosterSrc, usingMobile);

  return (
    <>
      {poster ? <CmsImage src={poster} alt="" fill sizes="100vw" preload={priority} className={className} /> : null}
      {activeSrc ? (
        <video
          key={activeSrc}
          className={className}
          src={toMediaUrl(activeSrc)}
          poster={poster || undefined}
          muted
          playsInline
          loop
          autoPlay
          preload="metadata"
          aria-hidden="true"
        />
      ) : null}
    </>
  );
}
