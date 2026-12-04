import Link from "next/link";

import { brandHomeLabel, brandName } from "@/constants/brand";
import { cn } from "@/lib/cn";

type HeaderBrandProps = {
  theme?: "dark" | "light";
};

export function HeaderBrand({ theme = "dark" }: HeaderBrandProps) {
  return (
    <Link href="/" className="brand-logo header-brand-link" aria-label={brandHomeLabel}>
      <span className={cn("header-brand-mark brand-logo-mark brand-logo-mark--nav", theme === "light" && "is-light")}>
        <span className="brand-logo-mark-text" aria-hidden="true">
          {brandName}
        </span>
        <span className="sr-only">{brandName}</span>
      </span>
    </Link>
  );
}
