import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type FilterTab = { value: string; label: string; count?: number | undefined };

/** Build an index URL that keeps the other query params (search, sort) and resets paging. */
export function indexHref(base: string, params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || value === "all" || (key === "page" && value === 1)) {
      continue;
    }
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${base}?${query}` : base;
}

export function FilterTabs({
  tabs,
  active,
  hrefFor,
  label,
}: {
  tabs: readonly FilterTab[];
  active: string;
  hrefFor: (value: string) => string;
  label: string;
}) {
  return (
    <nav aria-label={label} className="-mb-px flex flex-wrap gap-x-1 px-2 pt-2 sm:px-3">
      {tabs.map((tab) => {
        const isActive = tab.value === active;
        return (
          <Link
            key={tab.value}
            href={hrefFor(tab.value)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-t-[8px] border-b-2 px-2.5 text-[13.5px] sm:px-3 whitespace-nowrap transition-colors",
              isActive
                ? "border-(--a-primary) font-semibold text-(--a-primary)"
                : "border-transparent text-(--a-fg-2) hover:border-(--a-border-strong) hover:text-(--a-fg)",
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11.5px] tabular-nums",
                  isActive ? "bg-(--a-primary-soft)" : "bg-(--a-muted-bg) text-(--a-fg-3)",
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Plain GET search form: works without JavaScript and keeps filters in the URL. */
export function SearchBar({
  action,
  name = "q",
  defaultValue,
  placeholder,
  hidden,
  trailing,
}: {
  action: string;
  name?: string | undefined;
  defaultValue?: string | undefined;
  placeholder: string;
  hidden?: Record<string, string | undefined> | undefined;
  trailing?: ReactNode | undefined;
}) {
  return (
    <form action={action} method="get" role="search" className="flex flex-wrap items-center gap-2 px-4 py-3 sm:flex-nowrap">
      {Object.entries(hidden ?? {}).map(([key, value]) =>
        value ? <input key={key} type="hidden" name={key} value={value} /> : null,
      )}
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--a-fg-3)" />
        <input
          type="search"
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="h-9 w-full rounded-[9px] border border-(--a-border-strong) bg-(--a-surface) pr-3 pl-9 text-[14px] placeholder:text-(--a-fg-3) focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none"
        />
      </label>
      {trailing}
    </form>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  hrefFor,
  noun,
}: {
  page: number;
  totalPages: number;
  total: number;
  hrefFor: (page: number) => string;
  noun: string;
}) {
  if (total === 0) {
    return null;
  }
  const linkClass =
    "grid size-8 place-items-center rounded-[8px] border border-(--a-border-strong) bg-(--a-surface) text-(--a-fg-2) hover:bg-(--a-hover)";
  const disabledClass = "grid size-8 place-items-center rounded-[8px] border border-(--a-border) text-(--a-border-strong)";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-(--a-border) px-5 py-3">
      <p className="text-[13px] text-(--a-fg-2)">
        {total} {noun}
        {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
      </p>
      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className={linkClass} aria-label="Previous page">
            <ChevronLeft className="size-4" />
          </Link>
        ) : (
          <span className={disabledClass} aria-hidden="true">
            <ChevronLeft className="size-4" />
          </span>
        )}
        {page < totalPages ? (
          <Link href={hrefFor(page + 1)} className={linkClass} aria-label="Next page">
            <ChevronRight className="size-4" />
          </Link>
        ) : (
          <span className={disabledClass} aria-hidden="true">
            <ChevronRight className="size-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
