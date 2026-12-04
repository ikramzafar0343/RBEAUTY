"use client";

import { ExternalLink } from "lucide-react";

import type { AdminNavGroup } from "@/features/admin/model/navigation";

import { AdminBrand } from "./AdminBrand";
import { AdminNavList } from "./AdminNavList";

/** Desktop sidebar (≥ lg). Mobile uses the drawer opened from the top bar. */
export function AdminSidebar({ groups }: { groups: readonly AdminNavGroup[] }) {
  return (
    <aside className="print:hidden fixed inset-y-0 left-0 z-30 hidden w-(--a-sidebar-w) flex-col border-r border-(--a-border) bg-[#efebe3] lg:flex">
      <div className="flex h-(--a-topbar-h) items-center px-5">
        <AdminBrand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pt-3 pb-6">
        <AdminNavList groups={groups} layoutId="admin-nav-active-desktop" />
      </div>
      <div className="border-t border-(--a-border) px-3 py-3">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex h-9 items-center gap-2.5 rounded-[9px] px-3 text-[13.5px] font-medium text-(--a-fg-2) hover:bg-[rgba(105,38,43,0.06)] hover:text-(--a-fg)"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          View online store
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </aside>
  );
}
