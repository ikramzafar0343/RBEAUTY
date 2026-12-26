import { ImageOff, Pencil } from "lucide-react";

import { CmsImage } from "@/components/media/cms-image";
import { CATEGORY_LABELS } from "@/constants/catalog";
import { formatMoney } from "@/constants/commerce";
import { withListQuery } from "@/features/admin/model/returnPath";
import { ButtonLink } from "@/features/admin/ui/Button";
import { ProductStatusBadge, StockBadge } from "@/features/admin/ui/StatusBadge";
import { RowLink, Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { SerializedProduct } from "@/types/product";

import { DeleteProductButton } from "./DeleteProductButton";
import { isLowStock } from "./model/stock";
import { StockCell } from "./StockCell";
import { VariantStockCell } from "./VariantStockCell";

function Thumbnail({ product }: { product: SerializedProduct }) {
  const cover = [...product.images].sort((a, b) => a.order - b.order)[0];
  return (
    <span
      className="relative size-11 shrink-0 overflow-hidden rounded-[9px] border border-(--a-border)"
      style={{ background: product.tileColor ?? "var(--a-muted-bg)" }}
    >
      {cover ? (
        <CmsImage src={cover.url} alt="" fill sizes="44px" className="object-contain" />
      ) : (
        <ImageOff aria-hidden="true" className="absolute inset-0 m-auto size-4 text-(--a-fg-3)" />
      )}
    </span>
  );
}

export function ProductsTable({
  products,
  currency,
  canEditStock,
  canDelete = false,
  listQuery = "",
}: {
  products: readonly SerializedProduct[];
  currency: string;
  canEditStock: boolean;
  canDelete?: boolean;
  /** Query string of this list, so the product page can lead back to it. */
  listQuery?: string | undefined;
}) {
  return (
    <Table label="Products">
      <thead>
        <tr>
          <Th>Product</Th>
          <Th className="hidden sm:table-cell">Status</Th>
          <Th>Inventory</Th>
          <Th className="hidden md:table-cell">Collection</Th>
          <Th className="hidden text-right sm:table-cell">Price</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => {
          const href = withListQuery(`/admin/products/${product.id}`, listQuery);
          const low = isLowStock(product);
          const onSale = product.effectivePrice < product.price;
          return (
            <Tr key={product.id}>
              <Td>
                <div className="flex min-w-0 items-center gap-3">
                  <Thumbnail product={product} />
                  <div className="min-w-0">
                    <RowLink href={href} className="line-clamp-2 sm:line-clamp-1">
                      {product.title}
                    </RowLink>
                    <p className="truncate text-[12px] text-(--a-fg-3)">{product.sku}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 sm:hidden">
                      <ProductStatusBadge status={product.status} />
                      <span className="text-[12.5px] font-medium tabular-nums">
                        {formatMoney(product.effectivePrice, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              </Td>
              <Td className="hidden sm:table-cell">
                <ProductStatusBadge status={product.status} />
              </Td>
              <Td>
                {product.variants.length > 0 ? (
                  <VariantStockCell product={product} href={canEditStock ? href : null} />
                ) : canEditStock ? (
                  <StockCell
                    productId={product.id}
                    title={product.title}
                    stock={product.stock}
                    version={product.version}
                    low={low}
                  />
                ) : (
                  <span className="tabular-nums">{product.stock}</span>
                )}
                {low ? (
                  <div className="mt-1">
                    <StockBadge stock={product.stock} threshold={product.lowStockThreshold} />
                  </div>
                ) : null}
              </Td>
              <Td className="hidden text-(--a-fg-2) md:table-cell">
                {CATEGORY_LABELS[product.category] ?? product.category}
              </Td>
              <Td className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">
                {onSale ? (
                  <span className="block text-[12px] text-(--a-fg-3) line-through">
                    {formatMoney(product.price, currency)}
                  </span>
                ) : null}
                <span className="font-medium">{formatMoney(product.effectivePrice, currency)}</span>
              </Td>
              <Td className="text-right">
                <div className="inline-flex items-center justify-end gap-1">
                  <ButtonLink
                    href={href}
                    variant="ghost"
                    size="icon"
                    className="hidden sm:inline-flex"
                    aria-label={`Edit ${product.title}`}
                  >
                    <Pencil aria-hidden="true" />
                  </ButtonLink>
                  {canDelete ? <DeleteProductButton productId={product.id} title={product.title} compact /> : null}
                </div>
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}
