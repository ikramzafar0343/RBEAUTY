import Link from "next/link";

import { brandHomeLabel, brandName } from "@/constants/brand";
import { cn } from "@/lib/cn";

type LogoSize = "nav" | "watermark" | "inline" | "product" | "auth";

type LogoProps = {
  theme?: "dark" | "light";
  size?: LogoSize | undefined;
  className?: string | undefined;
  linked?: boolean | undefined;
  priority?: boolean | undefined;
};

const SIZE_CLASS: Record<LogoSize, string> = {
  nav: "brand-logo-mark--nav",
  watermark: "brand-logo-mark--watermark",
  inline: "brand-logo-mark--inline",
  product: "brand-logo-mark--product",
  auth: "brand-logo-mark--auth",
};

/** Text wordmark — no image logo. */
export function Logo({
  theme = "dark",
  size = "nav",
  className,
  linked = true,
}: LogoProps) {
  const mark = (
    <span
      className={cn(
        "brand-logo-mark",
        SIZE_CLASS[size],
        theme === "light" && "is-light",
        className,
      )}
    >
      <span className="brand-logo-mark-text" aria-hidden="true">
        {brandName}
      </span>
      <span className="sr-only">{brandName}</span>
    </span>
  );

  if (!linked) {
    return mark;
  }

  return (
    <Link href="/" className="brand-logo inline-flex max-w-full items-center" aria-label={brandHomeLabel}>
      {mark}
    </Link>
  );
}
