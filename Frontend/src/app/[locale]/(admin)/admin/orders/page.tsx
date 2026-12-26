import { SearchX, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ORDER_STATUS, ORDER_STATUS_LABELS, type OrderStatus } from "@/constants/order-status";
import { hasPermission } from "@/constants/roles";
import { firstParam, pageParam } from "@/features/admin/model/searchParams";
import { lookupOrderNumber } from "@/features/admin/orders/lookupOrder";
import { orderHref, OrdersTable } from "@/features/admin/orders/OrdersTable";
import { PaymentAlertsNotice } from "@/features/admin/orders/PaymentAlertsNotice";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Button } from "@/features/admin/ui/Button";
import { Card } from "@/features/admin/ui/Card";
import { FilterTabs, indexHref, Pagination, SearchBar } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { orderService } from "@/lib/api/orders";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 20;
const BASE = "/admin/orders";
const STATUSES = Object.values(ORDER_STATUS);

type OrdersSearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseStatus(value: string | undefined): OrderStatus | undefined {
  return STATUSES.find((status) => status === value);
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: OrdersSearchParams }) {
  const user = await requireAdminPage(["MANAGE_ORDERS"]);
  const params = await searchParams;
  const status = parseStatus(firstParam(params.status));
  const page = pageParam(params.page);
  const query = firstParam(params.q)?.trim() ?? "";

  const lookup = query ? await lookupOrderNumber(query) : null;
  if (lookup?.found) {
    redirect(orderHref(lookup.orderNumber));
  }

  const [list, summary, commerce] = await Promise.all([
    orderService.listAdmin(page, PAGE_SIZE, status),
    orderService.summarize(),
    orderService.getCommerceSettings(),
  ]);
  const counts = new Map(summary.byStatus.map((item) => [item.status, item.count]));
  const totalCount = summary.byStatus.reduce((sum, item) => sum + item.count, 0);
  const tabs = [
    { value: "all", label: "All", count: totalCount },
    ...STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value], count: counts.get(value) ?? 0 })),
  ];

  return (
    <AdminPage>
      <PageHeader title="Orders" description="Fulfil, track and follow up on every order placed in your store." />
      <PaymentAlertsNotice alerts={summary.paymentAlerts} />
      <Card>
        <FilterTabs
          label="Filter orders by status"
          tabs={tabs}
          active={status ?? "all"}
          hrefFor={(value) => indexHref(BASE, { status: value })}
        />
        <div className="border-t border-(--a-border)">
          <SearchBar
            action={BASE}
            defaultValue={query}
            placeholder="Find an order by number, e.g. MSF-260101-AB12CD"
            hidden={{ status }}
            trailing={
              <Button type="submit" variant="secondary">
                Find order
              </Button>
            }
          />
        </div>
        {lookup && !lookup.found ? (
          <p role="status" className="mx-4 mb-3 rounded-[9px] bg-(--a-warning-soft) px-3.5 py-2.5 text-[13.5px]">
            {lookup.message}
          </p>
        ) : null}
        {list.orders.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {status ? (
              <EmptyState
                icon={<SearchX />}
                title={`No ${ORDER_STATUS_LABELS[status].toLowerCase()} orders`}
                description="Orders move between these tabs as you update their status."
              />
            ) : (
              <EmptyState
                icon={<ShoppingBag />}
                title="Your orders will show up here"
                description="When a customer checks out, you'll be able to confirm, ship and track the order from this page."
              />
            )}
          </div>
        ) : (
          <>
            <OrdersTable orders={list.orders} currency={commerce.currency} canDelete={hasPermission(user.role, "DELETE_ORDERS")} />
            <Pagination
              page={list.pagination.page}
              totalPages={list.pagination.totalPages ?? list.pagination.page}
              total={list.pagination.total ?? list.orders.length}
              noun={(list.pagination.total ?? list.orders.length) === 1 ? "order" : "orders"}
              hrefFor={(target) => indexHref(BASE, { status, page: target })}
            />
          </>
        )}
      </Card>
    </AdminPage>
  );
}
