import type { Metadata } from "next";
import Link from "next/link";

import { OrderRow } from "@/features/account/order-parts";
import { requireCustomer } from "@/features/account/require-customer";
import { accountApi } from "@/lib/api/account";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Your orders",
  description: "Every order you placed while signed in.",
  path: "/account/orders",
  index: false,
});

const PAGE_SIZE = 10;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AccountOrdersPage({ searchParams }: Props) {
  await requireCustomer("/account/orders");
  const raw = (await searchParams).page;
  const page = Math.max(1, Math.min(1000, Number.parseInt(typeof raw === "string" ? raw : "1", 10) || 1));
  const { orders, pagination } = await accountApi.listOrders(page, PAGE_SIZE);
  return (
    <section className="account-card" aria-labelledby="orders-heading">
      <div className="account-card-head">
        <h2 id="orders-heading" className="account-card-title">
          Order history
        </h2>
        {pagination.total !== null ? (
          <span className="account-order-meta">
            {pagination.total} {pagination.total === 1 ? "order" : "orders"}
          </span>
        ) : null}
      </div>
      {orders.length > 0 ? (
        <ul className="account-order-list">
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </ul>
      ) : (
        <div className="account-empty">
          <p>No orders yet. Orders you place while signed in show up here.</p>
          <p className="account-order-meta">
            Ordered as a guest? <Link href="/orders/lookup" className="account-link">Find a guest order</Link>
          </p>
        </div>
      )}
      {pagination.hasPrev || pagination.hasNext ? (
        <nav className="account-pager" aria-label="Order pages">
          {pagination.hasPrev ? (
            <Link href={`/account/orders?page=${page - 1}`} className="luxury-button-outline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="account-order-meta">
            Page {page}
            {pagination.totalPages ? ` of ${pagination.totalPages}` : ""}
          </span>
          {pagination.hasNext ? (
            <Link href={`/account/orders?page=${page + 1}`} className="luxury-button-outline">
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </section>
  );
}
