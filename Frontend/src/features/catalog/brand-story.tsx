import { CmsImage } from "@/components/media/cms-image";
import {
  brandMark,
  brandStoryPortraitAlt,
  brandStoryPrimaryAlt,
  brandStorySecondaryAlt,
} from "@/constants/brand";
import type { StorefrontContent } from "@/constants/storefront";
import { GalleryVideo } from "@/features/catalog/gallery-video";
import { isVideoSrc } from "@/lib/media-src";
import { resolvePublicAssetSrc } from "@/lib/public-assets";

function StoryMedia({
  src,
  alt,
  sizes,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  className: string;
}) {
  const resolved = resolvePublicAssetSrc(src.trim());
  if (!resolved) {
    return null;
  }
  if (isVideoSrc(resolved)) {
    return <GalleryVideo className={className} src={resolved} label={alt} />;
  }
  return <CmsImage src={resolved} alt={alt} fill sizes={sizes} className={className} />;
}

export function BrandStory({ content }: { content: StorefrontContent }) {
  const leftSrc = content.brandStoryPrimarySrc || content.brandStorySecondarySrc;
  const leftAlt = content.brandStoryPrimarySrc ? brandStoryPrimaryAlt : brandStorySecondaryAlt;
  const rightSrc = content.brandStoryPortraitSrc || content.brandStorySecondarySrc;
  const rightAlt = content.brandStoryPortraitSrc ? brandStoryPortraitAlt : brandStorySecondaryAlt;

  return (
    <section className="brand-story" aria-labelledby="brand-story-title">
      <div className="brand-story-shell">
        <figure className="brand-story-still">
          {leftSrc ? (
            <StoryMedia
              src={leftSrc}
              alt={leftAlt}
              sizes="(max-width: 899px) 45vw, 16vw"
              className="brand-story-media"
            />
          ) : null}
        </figure>
        <div className="brand-story-copy">
          <h2 id="brand-story-title" className="sr-only">
            Our story
          </h2>
          <p className="brand-story-text">
            <span className="brand-story-name">{brandMark}</span> {content.brandStoryLead}{" "}
            {content.brandStoryMid} {content.brandStoryEnd}
          </p>
        </div>
        <figure className="brand-story-photo">
          <span className="brand-story-photo-clip">
            {rightSrc ? (
              <StoryMedia
                src={rightSrc}
                alt={rightAlt}
                sizes="(max-width: 899px) 45vw, 16vw"
                className="brand-story-media"
              />
            ) : null}
          </span>
        </figure>
      </div>
    </section>
  );
}
