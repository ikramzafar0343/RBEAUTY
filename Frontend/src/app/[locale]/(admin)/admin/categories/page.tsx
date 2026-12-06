import { FolderKanban } from "lucide-react";
import type { Metadata } from "next";

import { CategoriesTable } from "@/features/admin/categories/CategoriesTable";
import { CreateCategoryDialog } from "@/features/admin/categories/CreateCategoryDialog";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { Card } from "@/features/admin/ui/Card";
import { AdminPage, EmptyState, PageHeader } from "@/features/admin/ui/Page";
import { categoryService } from "@/lib/api/categories";

export const metadata: Metadata = { title: "Collections" };

export default async function AdminCategoriesPage() {
  await requireAdminPage(["MANAGE_PRODUCTS"]);
  const categories = await categoryService.listAdmin();

  return (
    <AdminPage>
      <PageHeader
        title="Collections"
        description="Create and manage product collections. They appear on every product’s Organization checklist and power collection pages."
        actions={<CreateCategoryDialog />}
      />
      <Card>
        {categories.length === 0 ? (
          <EmptyState
            icon={<FolderKanban aria-hidden="true" />}
            title="No collections yet"
            description="Add your first collection to start organizing products."
          />
        ) : (
          <CategoriesTable categories={categories} />
        )}
      </Card>
    </AdminPage>
  );
}
