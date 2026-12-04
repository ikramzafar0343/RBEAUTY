import type { Metadata } from "next";

import { ProductEditor } from "@/features/admin/products/ProductEditor";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { AdminPage } from "@/features/admin/ui/Page";
import { orderService } from "@/lib/api/orders";

export const metadata: Metadata = { title: "Add product" };

export default async function AdminNewProductPage() {
  await requireAdminPage(["MANAGE_PRODUCTS"]);
  const commerce = await orderService.getCommerceSettings();
  return (
    <AdminPage>
      <ProductEditor product={null} currency={commerce.currency} canDelete={false} />
    </AdminPage>
  );
}
