import type { Metadata } from "next";

import { requireAdminPage } from "@/features/admin/server/adminSession";
import { OnlineStoreEditor } from "@/features/admin/storefront/OnlineStoreEditor";
import { toDraftSnapshot } from "@/features/admin/storefront/snapshot";
import { categoryService } from "@/lib/api/categories";
import { productService } from "@/lib/api/products";
import { storefrontService } from "@/lib/api/storefront";

export const metadata: Metadata = { title: "Online Store" };

/** Hero video uploads are processed by the API while the editor waits (up to a few minutes). */
export const maxDuration = 180;

export default async function AdminOnlineStorePage() {
  await requireAdminPage(["MANAGE_CMS"]);
  const [draft, catalog, categories] = await Promise.all([
    storefrontService.getDraft(),
    productService.list({ status: "published", limit: 100 }),
    categoryService.listActive(),
  ]);
  return (
    <OnlineStoreEditor
      initial={toDraftSnapshot(draft)}
      productOptions={catalog.products.map((product) => ({ id: product.id, sku: product.sku, title: product.title }))}
      collectionOptions={categories.map((item) => ({ slug: item.slug, label: item.label }))}
    />
  );
}
