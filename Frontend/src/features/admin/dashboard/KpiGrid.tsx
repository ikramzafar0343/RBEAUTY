import { Clock, PackageOpen, Receipt, ShoppingBag, Wallet } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { formatMoney } from "@/constants/commerce";
import { Reveal } from "@/features/admin/ui/Reveal";
import { cn } from "@/lib/cn";

import type { DashboardData } from "./loadDashboard";

type Kpi = {
  id: string;
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  href?: string | undefined;
  attention?: boolean;
};

function buildKpis(data: DashboardData): Kpi[] {
  const other = data.otherCurrencies.map((row) => formatMoney(row.revenue, row.currency)).join(" and ");
  const kpis: Kpi[] = [
    {
      id: "revenue",
      label: "Total sales",
      value: formatMoney(data.revenue, data.currency),
      hint: other ? `Plus ${other}` : "Paid and cash orders, minus refunds",
      icon: <Wallet />,
    },
    {
      id: "orders",
      label: "Orders",
      value: data.orders.toLocaleString("en-US"),
      hint: "Paid by card or cash on delivery",
      icon: <ShoppingBag />,
      href: "/admin/orders",
    },
    {
      id: "aov",
      label: "Average order value",
      value: formatMoney(data.aov, data.currency),
      hint: "Per order, after refunds",
      icon: <Receipt />,
    },
    {
      id: "pending",
      label: "To fulfil",
      value: data.toFulfil.toLocaleString("en-US"),
      hint: data.toFulfil > 0 ? "New orders to confirm" : "Nothing waiting",
      icon: <Clock />,
      href: "/admin/orders?status=pending",
      attention: data.toFulfil > 0,
    },
  ];
  if (data.lowStock) {
    kpis.push({
      id: "low-stock",
      label: "Low stock",
      value: `${data.lowStock.count}${data.lowStock.capped ? "+" : ""}`,
      hint: data.lowStock.count > 0 ? "Listings at or below threshold" : "Stock levels healthy",
      icon: <PackageOpen />,
      href: "/admin/inventory?stock=low",
      attention: data.lowStock.count > 0,
    });
  }
  return kpis;
}

export function KpiGrid({ data }: { data: DashboardData }) {
  const kpis = buildKpis(data);
  return (
    <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {kpis.map((kpi, index) => {
        const body = (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-medium text-(--a-fg-2)">{kpi.label}</p>
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-7 place-items-center rounded-[8px] [&_svg]:size-[15px]",
                  kpi.attention ? "bg-(--a-warning-soft) text-(--a-warning)" : "bg-(--a-primary-soft) text-(--a-primary)",
                )}
              >
                {kpi.icon}
              </span>
            </div>
            <p className="mt-2 truncate text-[22px] leading-8 font-semibold tracking-tight tabular-nums">{kpi.value}</p>
            <p className="mt-0.5 truncate text-[12px] text-(--a-fg-3)">{kpi.hint}</p>
          </>
        );
        const cardClass =
          "block h-full rounded-[14px] border border-(--a-border) bg-(--a-surface) p-4 shadow-(--a-shadow-card)";
        return (
          <Reveal key={kpi.id} index={index} className={index === kpis.length - 1 && kpis.length % 2 === 1 ? "col-span-2 md:col-span-1" : undefined}>
            {kpi.href ? (
              <Link href={kpi.href} className={cn(cardClass, "transition-[border-color,box-shadow] hover:border-(--a-border-strong) hover:shadow-[0_4px_14px_rgba(36,29,27,0.08)]")}>
                {body}
              </Link>
            ) : (
              <div className={cardClass}>{body}</div>
            )}
          </Reveal>
        );
      })}
    </section>
  );
}
