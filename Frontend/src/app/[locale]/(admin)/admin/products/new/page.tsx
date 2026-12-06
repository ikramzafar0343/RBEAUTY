import type { Metadata } from "next";

import { ProductEditor } from "@/features/admin/products/ProductEditor";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AdminPage } from "@/features/admin/ui/Page";
import { categoryService } from "@/lib/api/categories";
import { orderService } from "@/lib/api/orders";

export const metadata: Metadata = { title: "Add product" };

export default async function AdminNewProductPage() {
  await requireAdminPage(["MANAGE_PRODUCTS"]);
  const [commerce, categories] = await Promise.all([
    orderService.getCommerceSettings(),
    categoryService.listActive(),
  ]);
  return (
    <AdminPage>
      <ProductEditor
        product={null}
        currency={commerce.currency}
        canDelete={false}
        categoryOptions={categories.map((item) => ({ slug: item.slug, label: item.label }))}
      />
    </AdminPage>
  );
}
