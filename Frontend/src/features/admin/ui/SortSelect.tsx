"use client";

import { ArrowDownUp } from "lucide-react";
import { useRouter } from "next/navigation";

/** Sort dropdown for index pages; navigates to `hrefs[value]` so the sort stays in the URL. */
export function SortSelect({
  value,
  options,
}: {
  value: string;
  options: ReadonlyArray<{ value: string; label: string; href: string }>;
}) {
  const router = useRouter();
  return (
    <label className="relative inline-flex h-9 shrink-0 items-center">
      <span className="sr-only">Sort products</span>
      <ArrowDownUp aria-hidden="true" className="pointer-events-none absolute left-2.5 size-4 text-(--a-fg-3)" />
      <select
        value={value}
        onChange={(event) => {
          const target = options.find((option) => option.value === event.target.value);
          if (target) {
            router.push(target.href);
          }
        }}
        className="h-9 cursor-pointer appearance-none rounded-[9px] border border-(--a-border-strong) bg-(--a-surface) pr-3 pl-8 text-[13.5px] text-(--a-fg-2) hover:bg-(--a-hover) focus:border-(--a-primary) focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
