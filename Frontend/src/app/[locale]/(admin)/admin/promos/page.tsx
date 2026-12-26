import { SearchX, TicketPercent } from "lucide-react";
import type { Metadata } from "next";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import { formatMoney } from "@/constants/commerce";
import { promoToday, promoWindowState } from "@/constants/promo";
import { firstParam } from "@/features/admin/model/searchParams";
import { DeletePromoButton } from "@/features/admin/promos/DeletePromoButton";
import { PromoActiveToggle } from "@/features/admin/promos/PromoActiveToggle";
import { PromoDialog } from "@/features/admin/promos/PromoDialog";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Badge, type BadgeTone } from "@/features/admin/ui/Badge";
import { Card } from "@/features/admin/ui/Card";
import { FilterTabs, indexHref, SearchBar } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import { orderService } from "@/lib/api/orders";
import { type PromoRow, promoService } from "@/lib/api/promo";

export const metadata: Metadata = { title: "Discounts" };

const BASE = "/admin/promos";
const TABS = ["all", "active", "inactive"] as const;
type PromoTab = (typeof TABS)[number];
const TAB_LABELS: Record<PromoTab, string> = { all: "All", active: "Active", inactive: "Inactive" };

function describeDiscount(promo: PromoRow, currency: string): string {
  const amount = Number(promo.amount);
  return promo.discount_type === DISCOUNT_TYPES.FIXED ? `${formatMoney(amount, currency)} off` : `${amount}% off`;
}

function describeMinimum(promo: PromoRow, currency: string): string {
  const minimum = Number(promo.min_subtotal);
  return minimum > 0 ? `Orders over ${formatMoney(minimum, currency)}` : "No minimum";
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(day));
}

function describeDates(promo: PromoRow): string | null {
  if (promo.starts_on && promo.ends_on) {
    return `${formatDay(promo.starts_on)} to ${formatDay(promo.ends_on)}`;
  }
  return promo.ends_on ? `Until ${formatDay(promo.ends_on)}` : promo.starts_on ? `From ${formatDay(promo.starts_on)}` : null;
}

function describeUses(promo: PromoRow): string {
  const total = promo.max_uses === null ? `${promo.used_count} used` : `${promo.used_count} of ${promo.max_uses} used`;
  return promo.max_uses_per_customer === null ? total : `${total}, ${promo.max_uses_per_customer} per customer`;
}

/** What a shopper would experience: a switched-on code can still be outside its dates or used up. */
function promoStatus(promo: PromoRow, today: string): { label: string; tone: BadgeTone } {
  if (!promo.active) {
    return { label: "Inactive", tone: "neutral" };
  }
  const state = promoWindowState({ startsOn: promo.starts_on, endsOn: promo.ends_on }, today);
  if (state !== "running") {
    return state === "ended" ? { label: "Expired", tone: "neutral" } : { label: "Scheduled", tone: "info" };
  }
  return promo.max_uses !== null && promo.used_count >= promo.max_uses
    ? { label: "Used up", tone: "warning" }
    : { label: "Active", tone: "success" };
}

export default async function AdminPromosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage(["MANAGE_PRODUCTS"]);
  const params = await searchParams;
  const tab = TABS.find((value) => value === firstParam(params.status)) ?? "all";
  const search = firstParam(params.q)?.trim().toUpperCase() ?? "";
  const [promos, commerce] = await Promise.all([promoService.list(), orderService.getCommerceSettings()]);
  const counts: Record<PromoTab, number> = {
    all: promos.length,
    active: promos.filter((promo) => promo.active).length,
    inactive: promos.filter((promo) => !promo.active).length,
  };
  const today = promoToday();
  // The API returns every code (newest first); filtering happens here.
  const visible = promos.filter(
    (promo) =>
      (tab === "all" || promo.active === (tab === "active")) && (!search || promo.code.includes(search)),
  );

  return (
    <AdminPage>
      <PageHeader
        title="Discounts"
        description="Codes customers can enter at checkout."
        actions={<PromoDialog currency={commerce.currency} />}
      />
      <Card>
        <FilterTabs
          label="Filter discounts"
          tabs={TABS.map((value) => ({ value, label: TAB_LABELS[value], count: counts[value] }))}
          active={tab}
          hrefFor={(value) => indexHref(BASE, { status: value, q: search || undefined })}
        />
        <div className="border-t border-(--a-border)">
          <SearchBar
            action={BASE}
            defaultValue={search}
            placeholder="Search discount codes"
            hidden={{ status: tab === "all" ? undefined : tab }}
          />
        </div>
        {visible.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {promos.length === 0 ? (
              <EmptyState
                icon={<TicketPercent />}
                title="Reward customers with a discount code"
                description="Create a percentage or fixed-amount code, with a minimum order, dates or a usage limit if you need them."
                action={<PromoDialog currency={commerce.currency} />}
              />
            ) : (
              <EmptyState icon={<SearchX />} title="No discounts match" description="Try a different search or filter." />
            )}
          </div>
        ) : (
          <>
            <Table label="Discount codes">
              <thead>
                <tr>
                  <Th>Code</Th>
                  <Th>Discount</Th>
                  <Th className="hidden lg:table-cell">Conditions</Th>
                  <Th className="hidden sm:table-cell">Status</Th>
                  <Th>Active</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {visible.map((promo) => {
                  const status = promoStatus(promo, today);
                  const dates = describeDates(promo);
                  return (
                    <Tr key={promo.id}>
                      <Td>
                        <span className="rounded-[6px] bg-(--a-muted-bg) px-2 py-1 font-mono text-[13px] font-semibold tracking-wide">
                          {promo.code}
                        </span>
                      </Td>
                      <Td>
                        <p className="font-medium">{describeDiscount(promo, commerce.currency)}</p>
                        <p className="text-[12px] text-(--a-fg-3)">{describeUses(promo)}</p>
                        {dates ? <p className="text-[12px] text-(--a-fg-3) lg:hidden">{dates}</p> : null}
                        <p className="text-[12px] text-(--a-fg-3) sm:hidden">{status.label}</p>
                      </Td>
                      <Td className="hidden text-(--a-fg-2) lg:table-cell">
                        <p>{describeMinimum(promo, commerce.currency)}</p>
                        {dates ? <p className="text-[12px] text-(--a-fg-3)">{dates}</p> : null}
                      </Td>
                      <Td className="hidden sm:table-cell">
                        <Badge tone={status.tone} dot>
                          {status.label}
                        </Badge>
                      </Td>
                      <Td>
                        <PromoActiveToggle promoId={promo.id} code={promo.code} active={promo.active} />
                      </Td>
                      <Td>
                        <div className="flex flex-col items-end sm:flex-row sm:justify-end">
                          <PromoDialog currency={commerce.currency} promo={promo} />
                          <DeletePromoButton promoId={promo.id} code={promo.code} />
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <p className="border-t border-(--a-border) px-5 py-3 text-[13px] text-(--a-fg-2)">
              {visible.length} discount{visible.length === 1 ? "" : "s"}
            </p>
          </>
        )}
      </Card>
    </AdminPage>
  );
}
