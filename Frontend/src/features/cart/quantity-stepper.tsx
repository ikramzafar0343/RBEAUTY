"use client";

import { useState, useTransition } from "react";

import { IconMinus, IconPlus } from "@/components/icons/icons";
import { updateCartQuantityAction } from "@/features/cart/actions";
import { CartLineHiddenFields } from "@/features/cart/cart-line-fields";
import { actionFailureMessage } from "@/lib/action-failure";
import { CHECKOUT_LIMITS, type LineCustomization } from "@/schemas/order";

type Line = {
  productId: string;
  quantity: number;
  size?: string | null | undefined;
  color?: string | null | undefined;
  customization?: LineCustomization | null | undefined;
};

/** Quantity buttons of one bag line. "+" stops at `limit` (stock, or 20 per item) and says why. */
export function QuantityStepper({ line, limit, title }: { line: Line; limit: number; title: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const atLimit = line.quantity >= limit;
  // Above the limit the line already says what is wrong.
  const limitNote = line.quantity !== limit ? null : limit === CHECKOUT_LIMITS.maxQuantity ? `Limit ${limit} per item` : "No more in stock";

  const change = (formData: FormData) =>
    startTransition(async () => {
      try {
        setMessage((await updateCartQuantityAction(formData)).error ?? null);
      } catch (error) {
        setMessage(actionFailureMessage(error, "We could not update your bag. Check your connection and try again."));
      }
    });

  const step = (quantity: number) => (
    <CartLineHiddenFields
      productId={line.productId}
      size={line.size}
      color={line.color}
      customization={line.customization}
      quantity={quantity}
    />
  );

  return (
    <div className="cart-item-stepper">
      <div className="cart-item-qty" role="group" aria-label={`Quantity of ${title}`} aria-busy={pending}>
        <form action={change}>
          {step(line.quantity - 1)}
          <button type="submit" className="cart-item-qty-btn" aria-label="Decrease quantity" disabled={pending}>
            <IconMinus />
          </button>
        </form>
        <span className="cart-item-qty-value">{line.quantity}</span>
        <form action={change}>
          {step(line.quantity + 1)}
          <button type="submit" className="cart-item-qty-btn" aria-label="Increase quantity" disabled={pending || atLimit}>
            <IconPlus />
          </button>
        </form>
      </div>
      <p className="cart-item-stepper-note" role="status">
        {message ?? limitNote}
      </p>
    </div>
  );
}
