import { IconBalance, IconLeather, IconStitch } from "@/components/icons/icons";
import { PillCta } from "@/components/motion/pill-cta";

const FIT_TIPS = [
  {
    title: "Read the product specs",
    description: "Check blade size, cord type, motor notes and what’s included before you order.",
    Icon: IconLeather,
  },
  {
    title: "Match it to your station",
    description: "Think about fades, bulk work, detailing and whether you need cordless power all day.",
    Icon: IconStitch,
  },
  {
    title: "Ask when unsure",
    description: "Message us on WhatsApp if you need help picking the right clipper, shear or kit.",
    Icon: IconBalance,
  },
] as const;

/** Gear-choice pathway — tips plus link to the fit & specs hub. */
export function SizeFitGuide() {
  return (
    <section className="features-section home-size-guide" aria-labelledby="size-guide-title">
      <div className="features-inner">
        <header className="features-header">
          <h2 id="size-guide-title" className="features-heading">
            Not sure which tool to pick?
          </h2>
          <p className="features-support">
            Use the specs on each product page, or browse our gear guide for a quick check.
          </p>
        </header>
        <ul className="features-grid">
          {FIT_TIPS.map(({ title, description, Icon }) => (
            <li key={title} className="feature-item">
              <span className="feature-icon">
                <Icon />
              </span>
              <h3 className="feature-title">{title}</h3>
              <p className="feature-desc">{description}</p>
            </li>
          ))}
        </ul>
        <div className="best-sellers-actions">
          <PillCta href="/size-guide" className="best-sellers-cta">
            View Gear Guide
          </PillCta>
        </div>
      </div>
    </section>
  );
}
