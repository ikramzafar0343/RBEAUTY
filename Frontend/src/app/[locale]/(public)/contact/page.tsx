import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { brandName } from "@/constants/brand";
import { INFO_STILLS } from "@/constants/site";
import { ContactDetails } from "@/features/content/contact-details";
import { ContactForm } from "@/features/content/contact-form";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description: "Questions about an order or a product? Email or WhatsApp our client care team.",
  path: "/contact",
});

export default async function ContactPage() {
  const storefront = await getStorefront();
  return (
    <div className="info-page info-page--editorial">
      <div className="mx-auto max-w-[1600px] px-6 md:px-20">
        <div className="info-page-shell info-page-shell--editorial">
          <figure className="ritual-still ritual-still--editorial">
            <div className="ritual-still-frame ritual-still-frame--fill">
              <Image
                src={INFO_STILLS.contact.src}
                alt={INFO_STILLS.contact.alt}
                fill
                sizes="(max-width: 899px) 70vw, 22rem"
                className="ritual-still-image"
                priority
              />
            </div>
          </figure>
          <div className="info-page-copy">
            <header className="section-intro info-page-intro">
              <span className="section-intro-eyebrow">Get in Touch</span>
              <h1 className="section-intro-title">Contact Us</h1>
              <p className="section-intro-description info-page-intro-description">
                {storefront.content.contactLead}
              </p>
            </header>
            <div className="info-page-content info-page-content--contact">
              <ContactDetails phone={storefront.content.supportPhone} address={storefront.content.supportAddress} />
              <div className="info-page-divider" aria-hidden="true" />
              <ContactForm />
              <p className="info-page-note">
                Our client care team responds within one business day, Monday through Saturday.
              </p>
              <div className="info-page-actions">
                <Link href="/about-us" className="luxury-button-outline" aria-label={`About ${brandName}`}>
                  About {brandName}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
