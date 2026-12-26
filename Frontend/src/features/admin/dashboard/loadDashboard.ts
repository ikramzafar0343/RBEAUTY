import "server-only";

import { hasAnyPermission, type Role } from "@/constants/roles";
import { isLowStock } from "@/features/admin/products/model/stock";
import { orderService, type OrderSummary } from "@/lib/api/orders";
import { productService } from "@/lib/api/products";
import type { OrderRecord } from "@/types/order";
import type { SerializedProduct } from "@/types/product";

/** Products scanned (lowest stock first) to count low-stock listings; the API caps pages at 100. */
const LOW_STOCK_SCAN = 100;

/** Sales periods of the dashboard; `days` undefined = all time. */
export const SALES_RANGES = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "all", label: "All time", days: undefined },
] as const;

export type SalesRange = (typeof SALES_RANGES)[number];

export type DashboardData = {
  currency: string;
  revenue: number;
  orders: number;
  aov: number;
  /** Sales in other currencies, shown separately. */
  otherCurrencies: OrderSummary["otherCurrencies"];
  /** New orders that are paid or cash on delivery. */
  toFulfil: number;
  paymentAlerts: OrderSummary["paymentAlerts"];
  recentOrders: OrderRecord[];
  topProducts: Array<{ sku: string; name: string; units: number; revenue: number }>;
  /** null when this role can't read the catalog (backend product permissions). */
  lowStock: { count: number; capped: boolean; items: SerializedProduct[] } | null;
};

async function loadLowStock(): Promise<NonNullable<DashboardData["lowStock"]>> {
  const page = await productService.list({ status: "all", sort: "stock", order: "asc", limit: LOW_STOCK_SCAN });
  const low = page.products.filter((product) => product.status !== "archived" && isLowStock(product));
  return { count: low.length, capped: low.length === LOW_STOCK_SCAN, items: low.slice(0, 5) };
}

export async function loadDashboard(role: Role, range: SalesRange): Promise<DashboardData> {
  const canReadCatalog = hasAnyPermission(role, ["MANAGE_PRODUCTS", "MANAGE_INVENTORY"]);
  const [summary, recent, lowStock] = await Promise.all([
    orderService.summarize(range.days),
    orderService.listAdmin(1, 6),
    canReadCatalog ? loadLowStock() : Promise.resolve(null),
  ]);
  return {
    currency: summary.currency,
    revenue: summary.revenue,
    orders: summary.orders,
    aov: summary.aov,
    otherCurrencies: summary.otherCurrencies,
    toFulfil: summary.toFulfil,
    paymentAlerts: summary.paymentAlerts,
    recentOrders: recent.orders,
    topProducts: summary.topSkus.slice(0, 5),
    lowStock,
  };
}
