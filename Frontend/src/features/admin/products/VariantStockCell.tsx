import Link from "next/link";

import type { SerializedProduct } from "@/types/product";

/** Products table: the total of a product counted per size/colour; the numbers are edited on its page. */
export function VariantStockCell({ product, href }: { product: SerializedProduct; href: string | null }) {
  const soldOut = product.variants.filter((variant) => variant.stock < 1).length;
  const summary = soldOut > 0 ? `${soldOut} of ${product.variants.length} options sold out` : `${product.variants.length} options`;
  return (
    <div className="text-[13.5px]">
      <span className="tabular-nums">{product.stock}</span>
      <p className="text-[12px] text-(--a-fg-3)">{summary}</p>
      {href ? (
        <Link href={href} className="relative z-10 text-[12.5px] font-medium underline underline-offset-2" aria-label={`Edit stock of ${product.title}`}>
          Edit stock
        </Link>
      ) : null}
    </div>
  );
}
