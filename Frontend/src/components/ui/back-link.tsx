import Link from "next/link";

import { IconArrowLeft } from "@/components/icons/icons";

/** The way back shown above a page's title. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="back-link no-print">
      <IconArrowLeft />
      {label}
    </Link>
  );
}
