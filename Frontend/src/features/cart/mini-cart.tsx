"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";

import { CustomizationDetails } from "@/components/commerce/customization-details";
import { OrderTotals } from "@/components/commerce/order-totals";
import { IconClose, IconTrash } from "@/components/icons/icons";
import { ActionForm } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { formatMoney } from "@/constants/storefront";
import { removeFromCartAction } from "@/features/cart/actions";
import { CartLineHiddenFields } from "@/features/cart/cart-line-fields";
import type { MiniCartSnapshot } from "@/features/cart/mini-cart-snapshot";
import { BAG_EVENT } from "@/lib/bag-events";
import { resolvePublicAssetSrc } from "@/lib/public-assets";
import { lockScroll } from "@/lib/scroll-lock";

type LoadState = { status: "loading" } | { status: "ready"; cart: MiniCartSnapshot } | { status: "error" };

async function fetchMiniCart(): Promise<MiniCartSnapshot> {
  const response = await fetch("/bff/cart", { cache: "no-store", credentials: "same-origin" });
  if (!response.ok) {
    throw new Error(`Mini cart request failed with ${response.status}`);
  }
  return (await response.json()) as MiniCartSnapshot;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MiniCart({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(() => {
    startTransition(async () => {
      try {
        setLoad({ status: "ready", cart: await fetchMiniCart() });
      } catch {
        setLoad({ status: "error" });
      }
    });
  }, []);
  const cart = load.status === "ready" ? load.cart : null;

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    refresh();
    const unlock = lockScroll();
    return () => {
      unlock();
    };
  }, [open, refresh]);

  useEffect(() => {
    const onBag = () => {
      refresh();
    };
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, [refresh]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") {
        return;
      }
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const nodes = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1,
      );
      if (nodes.length < 2) {
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    window.requestAnimationFrame(() => {
      const closeBtn = panelRef.current?.querySelector<HTMLElement>(".mini-cart-close");
      (closeBtn ?? panelRef.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    });
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="mini-cart">
      <button type="button" className="mini-cart-backdrop" aria-label="Close bag" onClick={onClose} />
      <aside ref={panelRef} className="mini-cart-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="mini-cart-head">
          <h2 id={titleId} className="mini-cart-title">
            Your Bag
          </h2>
          <button type="button" className="mini-cart-close" aria-label="Close bag" onClick={onClose}>
            <IconClose />
          </button>
        </header>
        {load.status === "error" ? (
          <p className="mini-cart-empty" role="alert">
            We could not load your bag. Please try again.
          </p>
        ) : !cart || cart.lines.length === 0 ? (
          <p className="mini-cart-empty">{pending || !cart ? "Updating..." : "Your bag is empty."}</p>
        ) : (
          <ul className="mini-cart-lines">
            {cart.lines.map((line) => (
              <li key={`${line.productId}-${line.size ?? ""}-${line.color ?? ""}-${line.customization?.name ?? ""}-${line.customization?.logoUrl ?? ""}`} className="mini-cart-line">
                <Link href={`/product/${line.productId}`} className="mini-cart-media" onClick={onClose}>
                  {line.image ? (
                    <Image
                      src={resolvePublicAssetSrc(line.image)}
                      alt=""
                      width={72}
                      height={72}
                      className="mini-cart-image"
                      unoptimized
                    />
                  ) : (
                    <span className="mini-cart-fallback" aria-hidden="true" />
                  )}
                </Link>
                <div className="mini-cart-copy">
                  <Link href={`/product/${line.productId}`} className="mini-cart-name" onClick={onClose}>
                    {line.title}
                  </Link>
                  <p className="mini-cart-meta">
                    Qty {line.quantity}
                    {line.size ? ` · ${line.size}` : ""}
                    {line.color ? ` · ${line.color}` : ""}
                  </p>
                  <CustomizationDetails customization={line.customization} />
                  {line.problem ? <p className="cart-item-problem">{line.problem}</p> : null}
                  <p className="mini-cart-price">{formatMoney(line.lineTotal, cart.currency)}</p>
                  <ActionForm
                    action={removeFromCartAction}
                    failure="We could not remove this item. Check your connection and try again."
                    onDone={refresh}
                  >
                    <CartLineHiddenFields
                      productId={line.productId}
                      size={line.size}
                      color={line.color}
                      customization={line.customization}
                    />
                    <ConfirmSubmit
                      className="mini-cart-remove"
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
              </li>
            ))}
          </ul>
        )}
        {cart && cart.lines.length > 0 ? (
          <div className="mini-cart-foot">
            <OrderTotals
              subtotal={cart.subtotal}
              shippingFee={cart.shippingFee}
              taxAmount={cart.taxAmount}
              taxLabel={cart.taxLabel}
              total={cart.total}
              currency={cart.currency}
            />
            <p className="mini-cart-note">{cart.freeShippingNote}</p>
            <p className="mini-cart-cod">Pay by card or cash on delivery at checkout (where available).</p>
            <Link href="/checkout" className="luxury-button-solid mini-cart-cta" onClick={onClose}>
              Checkout
            </Link>
            <Link href="/cart" className="luxury-button-outline mini-cart-cta" onClick={onClose}>
              View bag
            </Link>
          </div>
        ) : (
          <Link href="/collections/all" className="luxury-button-solid mini-cart-cta" onClick={onClose}>
            Continue shopping
          </Link>
        )}
      </aside>
    </div>
  );
}
