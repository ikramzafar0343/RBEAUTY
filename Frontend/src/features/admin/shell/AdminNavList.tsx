"use client";

import {
  CreditCard,
  FolderKanban,
  Headset,
  House,
  Inbox,
  type LucideIcon,
  Newspaper,
  Package,
  ShoppingBag,
  Store,
  Tag,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";

import { badgeCount } from "@/features/admin/model/alerts";
import { type AdminNavGroup, type AdminNavIcon, isNavItemActive } from "@/features/admin/model/navigation";
import { cn } from "@/lib/cn";
import { usePublicPathname } from "@/lib/use-public-pathname";

import { useAdminAlerts } from "./AdminAlertsProvider";

const ICONS: Record<AdminNavIcon, LucideIcon> = {
  home: House,
  orders: ShoppingBag,
  messages: Inbox,
  newsletter: Newspaper,
  products: Package,
  categories: FolderKanban,
  promos: Tag,
  storefront: Store,
  payments: CreditCard,
  support: Headset,
};

export function AdminNavList({
  groups,
  layoutId,
  onNavigate,
}: {
  groups: readonly AdminNavGroup[];
  /** Distinct per instance so the desktop sidebar and mobile drawer animate independently. */
  layoutId: string;
  onNavigate?: (() => void) | undefined;
}) {
  const pathname = usePublicPathname();
  const { alerts } = useAdminAlerts();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.id}>
          {group.label ? (
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-(--a-fg-2) uppercase">
              {group.label}
            </p>
          ) : null}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isNavItemActive(pathname, item);
              const count = badgeCount(alerts, item.id);
              return (
                <li key={item.id} className="relative">
                  {active ? (
                    <motion.span
                      layoutId={layoutId}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[9px] bg-(--a-primary) shadow-[0_1px_2px_rgba(66,23,27,0.3)]"
                      transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    />
                  ) : null}
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    {...(onNavigate ? { onClick: onNavigate } : {})}
                    className={cn(
                      "relative flex h-9 items-center gap-2.5 rounded-[9px] px-3 text-[14px] transition-colors duration-150",
                      active
                        ? "font-semibold text-white"
                        : "font-medium text-(--a-fg-2) hover:bg-[rgba(105,38,43,0.06)] hover:text-(--a-fg)",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-[17px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                    {item.label}
                    {count > 0 ? (
                      <span
                        className={cn(
                          "ml-auto min-w-5 rounded-full px-1.5 text-center text-[11.5px] leading-5 font-semibold tabular-nums",
                          active ? "bg-white text-(--a-primary)" : "bg-(--a-primary) text-white",
                        )}
                      >
                        {count > 99 ? "99+" : count}
                        <span className="sr-only"> need attention</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
