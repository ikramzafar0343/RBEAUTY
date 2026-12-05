import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { brandDescription, brandMark, brandTagline } from "@/constants/brand";
import { INFO_STILLS } from "@/constants/site";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = pageMetadata({
  title: "Our Story",
  description: brandDescription,
  path: "/about-us",
});

export default async function AboutPage() {
  const storefront = await getStorefront();
  const paragraphs = storefront.content.aboutCopy
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <div className="info-page info-page--editorial">
      <div className="mx-auto max-w-[1600px] px-6 md:px-20">
        <div className="info-page-shell info-page-shell--editorial">
          <figure className="ritual-still ritual-still--editorial">
            <div className="ritual-still-frame ritual-still-frame--fill">
              <Image
                src={INFO_STILLS.about.src}
                alt={INFO_STILLS.about.alt}
                fill
                sizes="(max-width: 899px) 70vw, 22rem"
                className="ritual-still-image"
                priority
              />
            </div>
          </figure>
          <div className="info-page-copy">
            <header className="section-intro info-page-intro">
              <span className="section-intro-eyebrow">OUR STORY</span>
              <h1 className="section-intro-title">{brandTagline}</h1>
            </header>
            <div className="info-page-content">
              {paragraphs.map((paragraph, index) => {
                if (index === 0) {
                  const lead = paragraph.startsWith(brandMark)
                    ? paragraph.slice(brandMark.length).replace(/^\s+/, "")
                    : paragraph;
                  return (
                    <p key={paragraph.slice(0, 48)} className="info-page-lead">
                      <span className="info-page-brand">{brandMark}</span> {lead}
                    </p>
                  );
                }
                const isHeading = paragraph.length < 48 && !/[.!?]$/.test(paragraph);
                if (isHeading) {
                  return (
                    <h2 key={paragraph.slice(0, 48)} className="info-page-subhead">
                      {paragraph}
                    </h2>
                  );
                }
                return <p key={paragraph.slice(0, 48)}>{paragraph}</p>;
              })}
              <div className="info-page-actions">
                <Link href="/collections/all" className="luxury-button-outline">
                  Shop The Collection
                </Link>
                <Link href="/contact" className="luxury-button-solid">
                  Contact Us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
