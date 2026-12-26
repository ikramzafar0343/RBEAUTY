"use client";

import { ChevronRight, ExternalLink, Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { totalAlerts } from "@/features/admin/model/alerts";
import { type AdminNavGroup, crumbsForPath } from "@/features/admin/model/navigation";
import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { usePublicPathname } from "@/lib/use-public-pathname";

import { AccountMenu } from "./AccountMenu";
import { useAdminAlerts } from "./AdminAlertsProvider";
import { MobileNavDrawer } from "./MobileNavDrawer";

export function AdminTopbar({
  groups,
  user,
}: {
  groups: readonly AdminNavGroup[];
  user: { name: string; email: string; role: string };
}) {
  const pathname = usePublicPathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const waiting = totalAlerts(useAdminAlerts().alerts);
  const crumbs = crumbsForPath(pathname);

  return (
    <header className="print:hidden sticky top-0 z-20 flex h-(--a-topbar-h) items-center gap-2 border-b border-(--a-border) bg-[rgba(255,255,255,0.86)] px-3 backdrop-blur-md sm:px-5">
      <Button
        variant="ghost"
        size="icon"
        className="relative lg:hidden"
        aria-label={waiting > 0 ? `Open navigation, ${waiting} need attention` : "Open navigation"}
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen(true)}
      >
        <Menu />
        {waiting > 0 ? (
          <span aria-hidden="true" className="absolute top-1 right-1 size-2.5 rounded-full border-2 border-white bg-(--a-primary)" />
        ) : null}
      </Button>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1 text-[14px]">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li
                key={`${crumb.label}-${index}`}
                className={last ? "flex min-w-0 items-center gap-1" : "hidden shrink-0 items-center gap-1 sm:flex"}
              >
                {index > 0 ? <ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 text-(--a-fg-3) sm:block" /> : null}
                {crumb.href && !last ? (
                  <Link href={crumb.href} className="text-(--a-fg-2) hover:text-(--a-primary)">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current={last ? "page" : undefined} className="truncate font-semibold text-(--a-fg)">
                    {crumb.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <ButtonLink href="/" external variant="ghost" size="sm" className="hidden md:inline-flex">
        <ExternalLink aria-hidden="true" />
        View store
      </ButtonLink>
      <AccountMenu name={user.name} email={user.email} role={user.role} />
      <MobileNavDrawer open={drawerOpen} onOpenChange={setDrawerOpen} groups={groups} />
    </header>
  );
}
