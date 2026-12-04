import Link from "next/link";

import { brandAdminHomeLabel, brandName } from "@/constants/brand";

export function AdminBrand({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  return (
    <Link
      href="/admin"
      aria-label={brandAdminHomeLabel}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className="flex items-center gap-2.5 rounded-[8px] px-1 py-1"
    >
      <span className="brand-logo-mark brand-logo-mark--inline text-(--a-fg)">
        <span className="brand-logo-mark-text" aria-hidden="true">
          {brandName}
        </span>
      </span>
      <span className="rounded-[5px] border border-(--a-border-strong) px-1.5 py-px text-[10.5px] font-semibold tracking-[0.08em] text-(--a-fg-2) uppercase">
        Admin
      </span>
    </Link>
  );
}
