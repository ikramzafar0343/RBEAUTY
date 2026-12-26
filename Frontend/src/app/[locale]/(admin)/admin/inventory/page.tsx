import { PackageOpen, PackageSearch, Plus } from "lucide-react";
import type { Metadata } from "next";

import { hasAnyPermission, hasPermission } from "@/constants/roles";
import { firstParam, pageParam } from "@/features/admin/model/searchParams";
import {
  loadProductsIndex,
  PRODUCT_SORTS,
  PRODUCT_TABS,
  type ProductSortKey,
  type ProductTab,
} from "@/features/admin/products/loadProductsIndex";
import { ProductsTable } from "@/features/admin/products/ProductsTable";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { ButtonLink } from "@/features/admin/ui/Button";
import { Card } from "@/features/admin/ui/Card";
import { FilterTabs, indexHref, Pagination, SearchBar } from "@/features/admin/ui/IndexControls";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { SortSelect } from "@/features/admin/ui/SortSelect";
import { orderService } from "@/lib/api/orders";

export const metadata: Metadata = { title: "Products" };

const BASE = "/admin/inventory";
const TAB_LABELS: Record<ProductTab, string> = {
  all: "All",
  published: "Published",
  draft: "Draft",
  archived: "Archived",
  low: "Low stock",
};

type ProductsSearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseTab(params: Record<string, string | string[] | undefined>): ProductTab {
  if (firstParam(params.stock) === "low") {
    return "low";
  }
  const status = firstParam(params.status);
  return PRODUCT_TABS.find((tab) => tab === status) ?? "all";
}

function parseSort(value: string | undefined): ProductSortKey {
  return (Object.keys(PRODUCT_SORTS) as ProductSortKey[]).find((key) => key === value) ?? "newest";
}

export default async function AdminProductsPage({ searchParams }: { searchParams: ProductsSearchParams }) {
  const user = await requireAdminPage(["MANAGE_PRODUCTS", "MANAGE_INVENTORY"]);
  const params = await searchParams;
  const tab = parseTab(params);
  const sort = parseSort(firstParam(params.sort));
  const search = firstParam(params.q)?.trim().slice(0, 100) ?? "";
  const page = pageParam(params.page);

  const [data, commerce] = await Promise.all([
    loadProductsIndex({ tab, search, sort, page }),
    orderService.getCommerceSettings(),
  ]);
  const canCreate = hasPermission(user.role, "MANAGE_PRODUCTS");
  const canEditStock = hasAnyPermission(user.role, ["MANAGE_PRODUCTS", "MANAGE_INVENTORY"]);
  const sortParam = sort === "newest" ? undefined : sort;
  const query = (overrides: Record<string, string | number | undefined>) =>
    indexHref(BASE, {
      ...(tab === "low" ? { stock: "low" } : { status: tab }),
      q: search || undefined,
      sort: sortParam,
      ...overrides,
    });
  const tabs = PRODUCT_TABS.map((value) => ({
    value,
    label: TAB_LABELS[value],
    count: value === "low" ? undefined : data.counts[value],
  }));

  return (
    <AdminPage>
      <PageHeader
        title="Products"
        description="Everything you sell, with stock you can adjust right from the list."
        actions={
          canCreate ? (
            <ButtonLink href="/admin/products/new" variant="primary">
              <Plus aria-hidden="true" />
              Add product
            </ButtonLink>
          ) : null
        }
      />
      <Card>
        <FilterTabs
          label="Filter products"
          tabs={tabs}
          active={tab}
          hrefFor={(value) =>
            indexHref(BASE, {
              ...(value === "low" ? { stock: "low" } : { status: value }),
              q: search || undefined,
              sort: sortParam,
            })
          }
        />
        <div className="border-t border-(--a-border)">
          <SearchBar
            action={BASE}
            defaultValue={search}
            placeholder="Search by title or SKU"
            hidden={{ status: tab === "low" || tab === "all" ? undefined : tab, stock: tab === "low" ? "low" : undefined, sort: sortParam }}
            trailing={
              tab === "low" ? null : (
                <SortSelect
                  value={sort}
                  options={(Object.keys(PRODUCT_SORTS) as ProductSortKey[]).map((key) => ({
                    value: key,
                    label: PRODUCT_SORTS[key].label,
                    href: query({ sort: key === "newest" ? undefined : key, page: undefined }),
                  }))}
                />
              )
            }
          />
        </div>
        {data.products.length === 0 ? (
          <div className="border-t border-(--a-border)">
            {search || tab !== "all" ? (
              <EmptyState
                icon={<PackageSearch />}
                title={tab === "low" ? "Nothing is running low" : "No products match"}
                description={
                  tab === "low"
                    ? "Products at or below their low-stock threshold will appear here."
                    : "Try a different search or filter."
                }
              />
            ) : (
              <EmptyState
                icon={<PackageOpen />}
                title="Add your first product"
                description="Products you add appear in your store once they're set to Active."
                action={
                  canCreate ? (
                    <ButtonLink href="/admin/products/new" variant="primary">
                      <Plus aria-hidden="true" />
                      Add product
                    </ButtonLink>
                  ) : null
                }
              />
            )}
          </div>
        ) : (
          <>
            <ProductsTable
              products={data.products}
              currency={commerce.currency}
              canEditStock={canEditStock}
              canDelete={canCreate}
              listQuery={query({ page }).split("?")[1]}
            />
            {data.pagination ? (
              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.totalPages ?? data.pagination.page}
                total={data.pagination.total ?? data.products.length}
                noun={(data.pagination.total ?? data.products.length) === 1 ? "product" : "products"}
                hrefFor={(target) => query({ page: target })}
              />
            ) : (
              <p className="border-t border-(--a-border) px-5 py-3 text-[13px] text-(--a-fg-2)">
                {data.products.length} product{data.products.length === 1 ? "" : "s"} running low
                {data.lowStockCapped ? " (checked the 100 lowest-stock products)" : ""}
              </p>
            )}
          </>
        )}
      </Card>
    </AdminPage>
  );
}
