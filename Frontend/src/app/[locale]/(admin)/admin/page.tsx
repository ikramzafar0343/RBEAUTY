import { Plus, Store } from "lucide-react";
import type { Metadata } from "next";

import { hasPermission } from "@/constants/roles";
import { LowStockCard, TopProductsCard } from "@/features/admin/dashboard/InsightCards";
import { KpiGrid } from "@/features/admin/dashboard/KpiGrid";
import { loadDashboard, SALES_RANGES } from "@/features/admin/dashboard/loadDashboard";
import { RecentOrdersCard } from "@/features/admin/dashboard/RecentOrdersCard";
import { storeHour } from "@/features/admin/model/dates";
import { STOREFRONT_EDITOR_HREF } from "@/features/admin/model/navigation";
import { firstParam, type RawSearchParam } from "@/features/admin/model/searchParams";
import { PaymentAlertsNotice } from "@/features/admin/orders/PaymentAlertsNotice";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { ButtonLink } from "@/features/admin/ui/Button";
import { FilterTabs, indexHref } from "@/features/admin/ui/IndexControls";
import { AdminPage, PageHeader } from "@/features/admin/ui/Page";

export const metadata: Metadata = { title: "Home" };

function greeting(): string {
  const hour = storeHour();
  if (hour < 12) {
    return "Good morning";
  }
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ range?: RawSearchParam }> }) {
  const user = await requireAdminPage();
  const wanted = firstParam((await searchParams).range);
  const range = SALES_RANGES.find((item) => item.value === wanted) ?? SALES_RANGES[3];
  const data = await loadDashboard(user.role, range);
  const firstName = user.name.trim().split(/\s+/)[0] ?? "";

  return (
    <AdminPage>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description="Here's what's happening with your store."
        actions={
          <>
            {hasPermission(user.role, "MANAGE_CMS") ? (
              <ButtonLink href={STOREFRONT_EDITOR_HREF} variant="secondary">
                <Store aria-hidden="true" />
                Customize store
              </ButtonLink>
            ) : null}
            {hasPermission(user.role, "MANAGE_PRODUCTS") ? (
              <ButtonLink href="/admin/products/new" variant="primary">
                <Plus aria-hidden="true" />
                Add product
              </ButtonLink>
            ) : null}
          </>
        }
      />
      <PaymentAlertsNotice alerts={data.paymentAlerts} />
      <div className="mb-3 border-b border-(--a-border)">
        <FilterTabs label="Sales period" tabs={SALES_RANGES} active={range.value} hrefFor={(value) => indexHref("/admin", { range: value })} />
      </div>
      <KpiGrid data={data} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RecentOrdersCard orders={data.recentOrders} currency={data.currency} />
        <div className="flex flex-col gap-5">
          <TopProductsCard products={data.topProducts} currency={data.currency} period={range.label} />
          {data.lowStock ? <LowStockCard lowStock={data.lowStock} /> : null}
        </div>
      </div>
    </AdminPage>
  );
}
