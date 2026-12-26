import type { Metadata } from "next";
import Link from "next/link";

import { toCatalogProduct } from "@/features/catalog/map-product";
import { ProductGrid } from "@/features/catalog/product-grid";
import { productService } from "@/lib/api/products";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

export const metadata: Metadata = pageMetadata({
  title: "Wishlist",
  description: "Products you saved to come back to.",
  path: "/wishlist",
  index: false,
});

export default async function WishlistPage() {
  const wishlist = await readWishlist();
  const [productsRaw, storefront] = await Promise.all([
    productService.getByIds(wishlist.ids),
    getStorefront(),
  ]);
  const products = productsRaw.map((item) =>
    toCatalogProduct(item, { hotSkus: storefront.content.bestSellerSkus }),
  );
  const empty = products.length === 0;

  return (
    <div className="wishlist-page">
      <div className="mx-auto max-w-[1600px] px-6 md:px-20">
        {empty ? (
          <div className="wishlist-empty">
            <span className="wishlist-eyebrow">Wishlist</span>
            <h1 className="wishlist-title">Your Wishlist Is Empty</h1>
            <p className="wishlist-description">
              Tap the heart on any product to keep it here, ready for when you restock your station.
            </p>
            <div className="wishlist-actions">
              <Link href="/collections/all" className="luxury-button-solid">
                Continue Shopping
              </Link>
              <Link href="/collections/new" className="luxury-button-outline">
                Explore New Arrivals
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="wishlist-header">
              <span className="wishlist-eyebrow">Wishlist</span>
              <h1 className="wishlist-title wishlist-title--compact">Your Saved Gear</h1>
              <p className="wishlist-description">
                {products.length} {products.length === 1 ? "product" : "products"} saved to your wishlist.
              </p>
            </div>
            <div className="wishlist-grid-wrap">
              <ProductGrid products={products} wishlistIds={wishlist.ids} columns={4} currency={storefront.commerce.currency} tileColors={storefront.content.productCardColors} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
