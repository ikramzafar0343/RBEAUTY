import Link from "next/link";
import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export function Table({ className, children, label }: { className?: string | undefined; children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className={cn("w-full border-collapse text-left text-[13.5px]", className)}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        "border-y border-(--a-border) bg-(--a-subtle) px-2 py-2.5 text-[12px] font-medium whitespace-nowrap text-(--a-fg-2) first:pl-4 last:pr-2 sm:px-4 sm:first:pl-5 sm:last:pr-5",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn("border-b border-(--a-border) px-2 py-3 align-middle first:pl-4 last:pr-2 sm:px-4 sm:first:pl-5 sm:last:pr-5", className)}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "group relative transition-colors duration-100 last:[&>td]:border-b-0 hover:bg-(--a-hover) focus-within:bg-(--a-hover)",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Primary cell link that stretches over the whole row (Shopify-style row click) while keeping a real,
 * keyboard-focusable anchor. Other interactive cells must set `relative z-10` to stay clickable.
 */
export function RowLink({ href, children, className }: { href: string; children: ReactNode; className?: string | undefined }) {
  return (
    <Link
      href={href}
      className={cn(
        "font-medium text-(--a-fg) after:absolute after:inset-0 after:content-[''] hover:text-(--a-primary) focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-(--a-primary)",
        className,
      )}
    >
      {children}
    </Link>
  );
}
