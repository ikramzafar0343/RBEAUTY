import { PackageCheck, TrendingUp } from "lucide-react";
import Link from "next/link";

import { formatMoney } from "@/constants/commerce";
import { ButtonLink } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { EmptyState } from "@/features/admin/ui/Page";
import { StockBadge } from "@/features/admin/ui/StatusBadge";

import type { DashboardData } from "./loadDashboard";

export function TopProductsCard({ products, currency, period }: { products: DashboardData["topProducts"]; currency: string; period: string }) {
  const maxUnits = Math.max(1, ...products.map((item) => item.units));
  return (
    <Card aria-labelledby="top-products-heading">
      <CardHeader id="top-products-heading" title="Top products" description={`By units sold, ${period.toLowerCase()}`} />
      {products.length === 0 ? (
        <EmptyState
          compact
          icon={<TrendingUp />}
          title="No sales in this period"
          description="Products from paid and cash on delivery orders in this period are ranked here."
        />
      ) : (
        <CardBody>
          <ol className="flex flex-col gap-3.5">
            {products.map((product, index) => (
              <li key={product.sku}>
                <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                  <p className="min-w-0 truncate">
                    <span className="mr-2 text-(--a-fg-3) tabular-nums">{index + 1}</span>
                    <span className="font-medium">{product.name}</span>
                  </p>
                  <p className="shrink-0 text-(--a-fg-2) tabular-nums">
                    {product.units} sold · {formatMoney(product.revenue, currency)}
                  </p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-(--a-muted-bg)" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-(--a-primary)"
                    style={{ width: `${Math.max(4, (product.units / maxUnits) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </CardBody>
      )}
    </Card>
  );
}

export function LowStockCard({ lowStock }: { lowStock: NonNullable<DashboardData["lowStock"]> }) {
  return (
    <Card aria-labelledby="low-stock-heading">
      <CardHeader
        id="low-stock-heading"
        title="Low stock"
        action={
          lowStock.count > 0 ? (
            <ButtonLink href="/admin/inventory?stock=low" variant="ghost" size="sm">
              View all
            </ButtonLink>
          ) : null
        }
      />
      {lowStock.items.length === 0 ? (
        <EmptyState
          compact
          icon={<PackageCheck />}
          title="Stock levels look healthy"
          description="Products at or below their low-stock threshold will show up here."
        />
      ) : (
        <ul className="border-t border-(--a-border)">
          {lowStock.items.map((product) => (
            <li key={product.id} className="border-b border-(--a-border) last:border-b-0">
              <Link
                href={`/admin/products/${product.id}`}
                className="flex items-center justify-between gap-3 px-5 py-3 text-[13.5px] hover:bg-(--a-hover)"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{product.title}</span>
                  <span className="block text-[12px] text-(--a-fg-3)">{product.sku}</span>
                </span>
                <StockBadge stock={product.stock} threshold={product.lowStockThreshold} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
