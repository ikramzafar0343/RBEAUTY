import { Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { CategoryRow } from "@/lib/api/categories";

import { DeleteCategoryButton } from "./DeleteCategoryButton";
import { EditCategoryButton } from "./EditCategoryDialog";

export function CategoriesTable({ categories }: { categories: readonly CategoryRow[] }) {
  return (
    <Table label="Collections">
      <thead>
        <tr>
          <Th>Collection</Th>
          <Th className="hidden sm:table-cell">Slug</Th>
          <Th className="hidden md:table-cell">Homepage</Th>
          <Th className="hidden md:table-cell">Products</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </thead>
      <tbody>
        {categories.map((category) => (
          <Tr key={category.id}>
            <Td>
              <p className="font-medium">{category.label}</p>
              <p className="text-[12px] text-(--a-fg-3) sm:hidden">{category.slug}</p>
              {!category.isActive ? (
                <p className="text-[12px] text-(--a-fg-3)">Inactive</p>
              ) : null}
            </Td>
            <Td className="hidden font-mono text-[12.5px] text-(--a-fg-2) sm:table-cell">{category.slug}</Td>
            <Td className="hidden text-(--a-fg-2) md:table-cell">
              {category.showOnHomepage && category.isActive ? "Yes" : "No"}
            </Td>
            <Td className="hidden tabular-nums text-(--a-fg-2) md:table-cell">{category.productCount}</Td>
            <Td className="text-right">
              <div className="inline-flex items-center justify-end gap-1">
                <EditCategoryButton category={category} />
                <DeleteCategoryButton category={category} />
              </div>
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
