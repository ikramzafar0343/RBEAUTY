import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Standard admin content column: consistent gutters and max width on every index/detail page. */
export function AdminPage({
  children,
  width = "wide",
  className,
}: {
  children: ReactNode;
  width?: "wide" | "narrow" | undefined;
  className?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 pt-5 pb-16 sm:px-6 lg:px-8 lg:pt-7",
        width === "wide" ? "max-w-[1200px]" : "max-w-[1000px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  back,
  meta,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode | undefined;
  back?: { href: string; label: string } | undefined;
  meta?: ReactNode | undefined;
  actions?: ReactNode | undefined;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className="mb-2 inline-flex items-center gap-1 text-[13px] text-(--a-fg-2) hover:text-(--a-primary)"
          >
            <span aria-hidden="true">←</span> {back.label}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="text-[22px] leading-8 font-semibold sm:text-[24px]">{title}</h1>
          {meta}
        </div>
        {description ? <p className="mt-1 max-w-2xl text-[14px] text-(--a-fg-2)">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  description?: ReactNode | undefined;
  action?: ReactNode | undefined;
  compact?: boolean | undefined;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", compact ? "py-8" : "py-14")}>
      <span
        aria-hidden="true"
        className="mb-4 grid size-12 place-items-center rounded-full bg-(--a-primary-soft) text-(--a-primary) [&_svg]:size-5"
      >
        {icon}
      </span>
      <p className="text-[15px] font-semibold">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-[13.5px] text-(--a-fg-2)">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string | undefined }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-md bg-(--a-muted-bg)", className)} />;
}
