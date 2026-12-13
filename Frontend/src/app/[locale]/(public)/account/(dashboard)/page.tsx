import type { Metadata } from "next";
import Link from "next/link";

import { CmsImage } from "@/components/media/cms-image";
import { ORDER_STATUS } from "@/constants/order-status";
import { formatMoney } from "@/constants/storefront";
import { OrderRow } from "@/features/account/order-parts";
import { requireCustomer } from "@/features/account/require-customer";
import { accountApi } from "@/lib/api/account";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { pageMetadata } from "@/lib/seo/metadata";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

export const metadata: Metadata = pageMetadata({
  title: "Your account",
  description: "Your orders, bag and saved details.",
  path: "/account",
  index: false,
});

const OPEN_STATUSES: readonly string[] = [ORDER_STATUS.PENDING, ORDER_STATUS.PROCESSING, ORDER_STATUS.SHIPPED];

export default async function AccountOverviewPage() {
  await requireCustomer("/account");
  const [orders, cart, wishlist, storefront] = await Promise.all([
    accountApi.listOrders(1, 50),
    resolveAndPruneCart(),
    readWishlist(),
    getStorefront(),
  ]);
  const currency = storefront.commerce.currency;
  const totalOrders = orders.pagination.total ?? orders.orders.length;
  const openOrders = orders.orders.filter((order) => OPEN_STATUSES.includes(order.status)).length;
  const recent = orders.orders.slice(0, 3);
  const bagLines = cart.items.slice(0, 4).flatMap((item) => {
    const product = cart.products.get(item.productId);
    if (!product) {
      return [];
    }
    const price = Number(product.effectivePrice ?? product.price ?? 0);
    return [{ item, product, lineTotal: price * item.quantity }];
  });
  const bagTotal = cart.items.reduce((sum, item) => {
    const product = cart.products.get(item.productId);
    return sum + Number(product?.effectivePrice ?? product?.price ?? 0) * item.quantity;
  }, 0);

  return (
    <div className="account-stack">
      <ul className="account-stats" aria-label="At a glance">
        <li className="account-stat">
          <span className="account-stat-value">{totalOrders}</span>
          <span className="account-stat-label">Orders</span>
        </li>
        <li className="account-stat">
          <span className="account-stat-value">{openOrders}</span>
          <span className="account-stat-label">On the way</span>
        </li>
        <li className="account-stat">
          <span className="account-stat-value">{cart.count}</span>
          <span className="account-stat-label">In your bag</span>
        </li>
        <li className="account-stat">
          <span className="account-stat-value">{wishlist.ids.length}</span>
          <span className="account-stat-label">Wishlist</span>
        </li>
      </ul>

      <section className="account-card" aria-labelledby="recent-orders-heading">
        <div className="account-card-head">
          <h2 id="recent-orders-heading" className="account-card-title">
            Recent orders
          </h2>
          {totalOrders > recent.length ? (
            <Link href="/account/orders" className="account-link">
              View all orders
            </Link>
          ) : null}
        </div>
        {recent.length > 0 ? (
          <ul className="account-order-list">
            {recent.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        ) : (
          <div className="account-empty">
            <p>You haven&apos;t placed an order yet. Orders you place while signed in show up here.</p>
            <Link href="/collections/all" className="luxury-button-solid">
              Start shopping
            </Link>
          </div>
        )}
      </section>

      <section className="account-card" aria-labelledby="bag-heading">
        <div className="account-card-head">
          <h2 id="bag-heading" className="account-card-title">
            Your bag
          </h2>
          {cart.items.length > 0 ? (
            <Link href="/cart" className="account-link">
              View bag
            </Link>
          ) : null}
        </div>
        {bagLines.length > 0 ? (
          <>
            <ul className="account-bag-list">
              {bagLines.map(({ item, product, lineTotal }) => (
                <li key={`${item.productId}-${item.size ?? ""}-${item.color ?? ""}`} className="account-bag-item">
                  <span className="account-bag-thumb">
                    {product.images[0]?.url ? (
                      <CmsImage src={product.images[0].url} alt="" fill sizes="56px" className="object-cover" />
                    ) : null}
                  </span>
                  <span className="account-bag-main">
                    <Link href={`/product/${product.id}`} className="account-bag-title">
                      {product.title}
                    </Link>
                    <span className="account-order-meta">
                      Qty {item.quantity}
                      {item.size ? ` · ${item.size}` : ""}
                      {item.color ? ` · ${item.color}` : ""}
                    </span>
                  </span>
                  <span className="account-order-total">{formatMoney(lineTotal, currency)}</span>
                </li>
              ))}
            </ul>
            {cart.items.length > bagLines.length ? (
              <p className="account-order-meta">and {cart.items.length - bagLines.length} more in your bag</p>
            ) : null}
            <div className="account-bag-foot">
              <span>
                Subtotal <strong>{formatMoney(bagTotal, currency)}</strong>
              </span>
              <Link href="/checkout" className="luxury-button-solid">
                Checkout
              </Link>
            </div>
          </>
        ) : (
          <div className="account-empty">
            <p>Your bag is empty. Items you add are saved to your account, so they&apos;re here on any device.</p>
          </div>
        )}
      </section>
    </div>
  );
}
