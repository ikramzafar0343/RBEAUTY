"use client";

import { unstable_rethrow } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { OrderTotals } from "@/components/commerce/order-totals";
import { quotePromoAction } from "@/features/checkout/actions";

export type CheckoutTotalsValue = {
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  taxLabel: string;
  total: number;
};

export type AppliedPromo = CheckoutTotalsValue & { code: string };

type Pricing = {
  /** What the shopper sees and what the order is allowed to cost. */
  totals: CheckoutTotalsValue;
  currency: string;
  promo: AppliedPromo | null;
  pending: boolean;
  error: string | null;
  /** Prices the bag with a code on the server; resolves to true when the code was accepted. */
  apply: (code: string, email: string) => Promise<boolean>;
  remove: () => void;
  /** The order was refused because of the code. */
  reject: (message: string) => void;
};

const PricingContext = createContext<Pricing | null>(null);

export function useCheckoutPricing(): Pricing {
  const pricing = useContext(PricingContext);
  if (!pricing) {
    throw new Error("useCheckoutPricing needs a CheckoutPricingProvider");
  }
  return pricing;
}

/** Shares the promo code between the form (enters it) and the order summary (shows its effect). */
export function CheckoutPricingProvider({
  base,
  currency,
  initialPromo,
  children,
}: {
  /** Totals without a promo code, from the server. */
  base: CheckoutTotalsValue;
  currency: string;
  initialPromo: AppliedPromo | null;
  children: ReactNode;
}) {
  const [promo, setPromo] = useState(initialPromo);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const apply = useCallback(async (code: string, email: string) => {
    setPending(true);
    setError(null);
    try {
      const result = await quotePromoAction(code, email);
      if ("error" in result) {
        setPromo(null);
        setError(result.error);
        return false;
      }
      setPromo(result.quote);
      return true;
    } catch (cause) {
      unstable_rethrow(cause);
      setError("We could not check this code. Check your connection and try again.");
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  // The bag or its prices changed under an applied code: price the code again.
  const promoCode = promo?.code;
  const outdated = promo !== null && promo.subtotal !== base.subtotal;
  useEffect(() => {
    if (!outdated || !promoCode) {
      return;
    }
    let current = true;
    const settle = (next: AppliedPromo | null, message: string | null) => {
      if (current) {
        setPromo(next);
        setError(message);
      }
    };
    quotePromoAction(promoCode, "").then(
      (result) => {
        if ("error" in result) {
          settle(null, result.error);
        } else if (result.quote.subtotal === base.subtotal) {
          settle(result.quote, null);
        } else {
          settle(null, "Prices changed. Apply the code again.");
        }
      },
      () => settle(null, "We could not check your code again. Check your connection and apply it again."),
    );
    return () => {
      current = false;
    };
  }, [outdated, promoCode, base.subtotal]);

  const value = useMemo<Pricing>(
    () => ({
      totals: promo && !outdated ? promo : base,
      currency,
      promo,
      pending: pending || outdated,
      error,
      apply,
      remove: () => {
        setPromo(null);
        setError(null);
      },
      reject: (message) => {
        setPromo(null);
        setError(message);
      },
    }),
    [apply, base, currency, error, outdated, pending, promo],
  );

  return <PricingContext value={value}>{children}</PricingContext>;
}

export function CheckoutTotals() {
  const { totals, currency, pending } = useCheckoutPricing();
  return (
    <div aria-live="polite" aria-busy={pending}>
      <OrderTotals {...totals} currency={currency} />
    </div>
  );
}
