import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { BagOverflowNote } from "@/components/commerce/bag-overflow-note";
import { CustomizationDetails } from "@/components/commerce/customization-details";
import { OrderTotals } from "@/components/commerce/order-totals";
import { IconHeart, IconTrash } from "@/components/icons/icons";
import { ActionForm } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { CATEGORY_LABELS } from "@/constants/catalog";
import { calculateOrderTotals, getFreeShippingNote } from "@/constants/commerce";
import { formatMoney } from "@/constants/storefront";
import { moveCartItemToWishlistAction, removeFromCartAction } from "@/features/cart/actions";
import { CartLineHiddenFields } from "@/features/cart/cart-line-fields";
import { QuantityStepper } from "@/features/cart/quantity-stepper";
import { orderService } from "@/lib/api/orders";
import { paymentService } from "@/lib/api/payments";
import { paymentSentence } from "@/lib/payment-text";
import { resolvePublicAssetSrc } from "@/lib/public-assets";
import { resolveCart } from "@/lib/resolve-cart";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Your Bag",
  description: "Review the items in your bag before checkout.",
  path: "/cart",
  index: false,
});

const UPDATE_FAILED = "We could not update your bag. Check your connection and try again.";

export default async function CartPage({ searchParams }: { searchParams: Promise<{ unavailable?: string | string[] }> }) {
  const [{ unavailable }, cart, commerce, payments] = await Promise.all([
    searchParams,
    resolveCart(),
    orderService.getCommerceSettings(),
    paymentService.displayOptions(),
  ]);
  const onSale = new Set(cart.items);
  const lines = cart.lines.map(({ item, product, problem, limit }) => ({
    ...item,
    product,
    problem,
    limit,
    lineTotal: product && onSale.has(item) ? product.effectivePrice * item.quantity : 0,
  }));
  const hasProblem = lines.some((line) => line.problem);
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const totals = calculateOrderTotals(subtotal, commerce);
  const empty = lines.length === 0;

  return (
    <div className={`cart-page${empty ? " cart-page--empty" : ""}`}>
      <div className="mx-auto max-w-[1600px] px-6 md:px-20">
        <BagOverflowNote more={cart.more} lost={cart.lost} />
        {unavailable ? (
          <p className="cart-notice" role="status">
            Some items from that order are sold out or no longer sold, so they were not added in full.
          </p>
        ) : null}
        {empty ? (
          <div className="cart-empty">
            <span className="section-intro-eyebrow">Shopping Bag</span>
            <h1 className="cart-empty-title">Your Bag Is Empty</h1>
            <p className="cart-empty-description">
              Browse clippers, shears, styling products and barber kits, then add what you need to start checkout.
            </p>
            <div className="cart-empty-actions">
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
            <header className="section-intro cart-page-intro">
              <span className="section-intro-eyebrow">Shopping Bag</span>
              <h1 className="section-intro-title">Your Selection</h1>
              <p className="section-intro-description">Review your bag before checkout.</p>
            </header>
            <div className="cart-layout">
              <div className="cart-items-list">
                {lines.map((line) => {
                  const title = line.product?.title ?? "Item no longer sold";
                  const image = line.product?.images?.[0]?.url;
                  const category = String(line.product?.category ?? "all");
                  return (
                    <article key={`${line.productId}-${line.size ?? ""}-${line.color ?? ""}-${line.customization?.name ?? ""}-${line.customization?.logoUrl ?? ""}`} className="cart-item-card">
                      <Link href={`/product/${line.productId}`} className="cart-item-media">
                        {image ? (
                          <Image
                            src={resolvePublicAssetSrc(image)}
                            alt={title}
                            fill
                            className="cart-item-image"
                            sizes="160px"
                            unoptimized
                          />
                        ) : null}
                      </Link>
                      <div className="cart-item-body">
                        <div className="cart-item-top">
                          <div className="cart-item-details">
                            <span className="cart-item-category">{(CATEGORY_LABELS[category] ?? "Collection").toUpperCase()}</span>
                            <Link href={`/product/${line.productId}`} className="cart-item-name">
                              {title}
                            </Link>
                            <div className="cart-item-meta">
                              {line.color ? <span className="cart-item-color">{line.color}</span> : null}
                              {line.size ? <span className="cart-item-size">Size: {line.size}</span> : null}
                            </div>
                            <CustomizationDetails customization={line.customization} />
                            {line.problem ? <p className="cart-item-problem">{line.problem}</p> : null}
                          </div>
                          <div className="cart-item-side">
                            <QuantityStepper line={line} limit={line.limit} title={title} />
                            <p className="cart-item-price">{formatMoney(line.lineTotal, commerce.currency)}</p>
                          </div>
                        </div>
                        <div className="cart-item-actions">
                          <ActionForm action={moveCartItemToWishlistAction} failure={UPDATE_FAILED}>
                            <CartLineHiddenFields
                              productId={line.productId}
                              size={line.size}
                              color={line.color}
                              customization={line.customization}
                            />
                            <ConfirmSubmit
                              className="cart-item-link"
                              message="Move this item to your wishlist?"
                              label={
                                <>
                                  <IconHeart />
                                  <span>Move to wishlist</span>
                                </>
                              }
                            />
                          </ActionForm>
                          <ActionForm action={removeFromCartAction} failure={UPDATE_FAILED}>
                            <CartLineHiddenFields
                              productId={line.productId}
                              size={line.size}
                              color={line.color}
                              customization={line.customization}
                            />
                            <ConfirmSubmit
                              className="cart-item-link"
                              message="Remove this item from your bag?"
                              label={
                                <>
                                  <IconTrash />
                                  <span>Remove</span>
                                </>
                              }
                            />
                          </ActionForm>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <aside className="cart-summary">
                <p className="cart-summary-label">Order summary</p>
                <OrderTotals
                  subtotal={totals.subtotal}
                  shippingFee={totals.shippingFee}
                  taxAmount={totals.taxAmount}
                  taxLabel={totals.taxLabel}
                  total={totals.total}
                  currency={commerce.currency}
                />
                <p className="checkout-note">{getFreeShippingNote(commerce)}</p>
                <p className="checkout-note">{paymentSentence(payments)}</p>
                <div className="cart-summary-actions">
                  {hasProblem ? (
                    <p className="cart-item-problem" role="status">
                      Some items can&apos;t be ordered as they are. Fix the marked items to check out.
                    </p>
                  ) : (
                    <Link href="/checkout" className="luxury-button-solid">
                      Checkout
                    </Link>
                  )}
                  <Link href="/collections/all" className="luxury-button-outline">
                    Continue Shopping
                  </Link>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
