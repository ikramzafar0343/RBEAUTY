import { SearchX, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ORDER_STATUS, ORDER_STATUS_LABELS } from "@/constants/order-status";
import { hasPermission } from "@/constants/roles";
import { pageParam } from "@/features/admin/model/searchParams";
import { OrderFilterBar } from "@/features/admin/orders/OrderFilterBar";
import { hasExtraFilters, parseOrderFilters, toApiFilters } from "@/features/admin/orders/orderFilters";
import { orderHref, OrdersTable } from "@/features/admin/orders/OrdersTable";
import { PaymentAlertsNotice } from "@/features/admin/orders/PaymentAlertsNotice";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Card } from "@/features/admin/ui/Card";
import { ExportButton } from "@/features/admin/ui/ExportButton";
import { FilterTabs, indexHref, Pagination } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { orderService } from "@/lib/api/orders";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 20;
const BASE = "/admin/orders";
const STATUSES = Object.values(ORDER_STATUS);

type OrdersSearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOrdersPage({ searchParams }: { searchParams: OrdersSearchParams }) {
  const user = await requireAdminPage(["MANAGE_ORDERS"]);
  const params = await searchParams;
  const filters = parseOrderFilters(params);
  const { status } = filters;
  const page = pageParam(params.page);
  const filtered = hasExtraFilters(filters);

  const [list, summary, commerce] = await Promise.all([
    orderService.listAdmin(page, PAGE_SIZE, toApiFilters(filters)),
    orderService.summarize(),
    orderService.getCommerceSettings(),
  ]);
  const onlyMatch = list.orders.length === 1 ? list.orders[0] : undefined;
  if (onlyMatch && filters.q.replace(/^#/, "").toUpperCase() === onlyMatch.orderNumber) {
    redirect(orderHref(onlyMatch.orderNumber));
  }
  const lastPage = list.pagination.totalPages ?? 1;
  if (list.orders.length === 0 && lastPage >= 1 && page > lastPage) {
    redirect(indexHref(BASE, { ...filters, page: lastPage }));
  }
  const counts = new Map(summary.byStatus.map((item) => [item.status, item.count]));
  const totalCount = summary.byStatus.reduce((sum, item) => sum + item.count, 0);
  const tabs = [
    { value: "all", label: "All", count: filtered ? undefined : totalCount },
    // The counts cover all orders, so they are left out while a search or filter is on.
    ...STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value], count: filtered ? undefined : (counts.get(value) ?? 0) })),
  ];

  return (
    <AdminPage>
      <PageHeader
        title="Orders"
        description="Fulfil, track and follow up on every order placed in your store."
        actions={list.orders.length > 0 ? <ExportButton href={indexHref("/bff/admin/orders/export", filters)} fileName="orders.csv" /> : null}
      />
      <PaymentAlertsNotice alerts={summary.paymentAlerts} />
      <Card>
        <FilterTabs
          label="Filter orders by status"
          tabs={tabs}
          active={status ?? "all"}
          hrefFor={(value) => indexHref(BASE, { ...filters, status: value })}
        />
        <div className="border-t border-(--a-border)">
          <OrderFilterBar key={indexHref(BASE, filters)} action={BASE} filters={filters} clearHref={indexHref(BASE, { status })} />
        </div>
        {list.orders.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {filtered ? (
              <EmptyState
                icon={<SearchX />}
                title="No orders match"
                description="Try part of the order number, the customer's name, email or phone, or clear the filters."
              />
            ) : status ? (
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
            <OrdersTable orders={list.orders} currency={commerce.currency} canDelete={hasPermission(user.role, "DELETE_ORDERS")} listQuery={indexHref("", { ...filters, page }).slice(1)} />
            <Pagination
              page={list.pagination.page}
              totalPages={list.pagination.totalPages ?? list.pagination.page}
              total={list.pagination.total ?? list.orders.length}
              noun={(list.pagination.total ?? list.orders.length) === 1 ? "order" : "orders"}
              hrefFor={(target) => indexHref(BASE, { ...filters, page: target })}
            />
          </>
        )}
      </Card>
    </AdminPage>
  );
}
