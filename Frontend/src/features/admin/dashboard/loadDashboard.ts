import "server-only";

import { hasAnyPermission, type Role } from "@/constants/roles";
import { isLowStock } from "@/features/admin/products/model/stock";
import { orderService } from "@/lib/api/orders";
import { productService } from "@/lib/api/products";
import type { OrderRecord } from "@/types/order";
import type { SerializedProduct } from "@/types/product";

/** Products scanned (lowest stock first) to count low-stock listings; the API caps pages at 100. */
const LOW_STOCK_SCAN = 100;

export type DashboardData = {
  currency: string;
  revenue: number;
  orders: number;
  aov: number;
  pending: number;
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

export async function loadDashboard(role: Role): Promise<DashboardData> {
  const canReadCatalog = hasAnyPermission(role, ["MANAGE_PRODUCTS", "MANAGE_INVENTORY"]);
  const [summary, recent, commerce, lowStock] = await Promise.all([
    orderService.summarize(),
    orderService.listAdmin(1, 6),
    orderService.getCommerceSettings(),
    canReadCatalog ? loadLowStock() : Promise.resolve(null),
  ]);
  return {
    currency: commerce.currency,
    revenue: summary.revenue,
    orders: summary.orders,
    aov: summary.aov,
    pending: summary.byStatus.find((item) => item.status === "pending")?.count ?? 0,
    recentOrders: recent.orders,
    topProducts: summary.topSkus.slice(0, 5),
    lowStock,
  };
}
