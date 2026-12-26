import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { hasPermission } from "@/constants/roles";
import { listHref } from "@/features/admin/model/returnPath";
import { firstParam } from "@/features/admin/model/searchParams";
import { categoryOptionsFor, draftFromProduct } from "@/features/admin/products/model/productDraft";
import { ProductEditor } from "@/features/admin/products/ProductEditor";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AdminPage } from "@/features/admin/ui/Page";
import { categoryService } from "@/lib/api/categories";
import { orderService } from "@/lib/api/orders";
import { productIdSchema } from "@/lib/api/path";
import { productService } from "@/lib/api/products";
import { AppError } from "@/lib/app-error";
import type { SerializedProduct } from "@/types/product";

type ProductParams = Promise<{ id: string }>;
type ListSearchParams = Promise<{ list?: string | string[] }>;

const EDIT_PERMISSIONS = ["MANAGE_PRODUCTS", "MANAGE_INVENTORY"] as const;

/** Request-scoped so metadata and the page share one upstream read. */
const loadProduct = cache(async (id: string): Promise<SerializedProduct> => {
  if (!productIdSchema.safeParse(id).success) {
    notFound();
  }
  try {
    return await productService.getAdmin(id);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      notFound();
    }
    throw error;
  }
});

export async function generateMetadata({ params }: { params: ProductParams }): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  return { title: product.title };
}

export default async function AdminEditProductPage({ params, searchParams }: { params: ProductParams; searchParams: ListSearchParams }) {
  const user = await requireAdminPage(EDIT_PERMISSIONS);
  const { id } = await params;
  const [product, commerce, categories] = await Promise.all([
    loadProduct(id),
    orderService.getCommerceSettings(),
    hasPermission(user.role, "MANAGE_PRODUCTS") ? categoryService.listAdmin() : categoryService.listActive(),
  ]);
  return (
    <AdminPage>
      <ProductEditor
        key={product.id}
        product={product}
        currency={commerce.currency}
        categoryOptions={categoryOptionsFor(categories, draftFromProduct(product).categories)}
        returnTo={listHref("/admin/inventory", firstParam((await searchParams).list))}
        canDelete={hasPermission(user.role, "MANAGE_PRODUCTS")}
      />
    </AdminPage>
  );
}
