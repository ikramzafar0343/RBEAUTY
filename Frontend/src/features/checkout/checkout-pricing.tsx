"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { OrderTotals } from "@/components/commerce/order-totals";
import { quotePromoAction } from "@/features/checkout/actions";
import { actionFailureMessage } from "@/lib/action-failure";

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
  // `pricedFor`: the bag subtotal on the page when the code was priced.
  const [applied, setApplied] = useState(initialPromo ? { promo: initialPromo, pricedFor: base.subtotal } : null);
  const promo = applied?.promo ?? null;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const apply = useCallback(async (code: string, email: string) => {
    setPending(true);
    setError(null);
    try {
      const result = await quotePromoAction(code, email);
      if ("error" in result) {
        setApplied(null);
        setError(result.error);
        return false;
      }
      setApplied({ promo: result.quote, pricedFor: base.subtotal });
      return true;
    } catch (cause) {
      setError(actionFailureMessage(cause, "We could not check this code. Check your connection and try again."));
      return false;
    } finally {
      setPending(false);
    }
  }, [base.subtotal]);

  // The bag or its prices changed under an applied code: price the code again.
  const promoCode = promo?.code;
  const outdated = applied !== null && applied.pricedFor !== base.subtotal;
  useEffect(() => {
    if (!outdated || !promoCode) {
      return;
    }
    let current = true;
    const settle = (next: AppliedPromo | null, message: string | null) => {
      if (current) {
        setApplied(next ? { promo: next, pricedFor: base.subtotal } : null);
        setError(message);
      }
    };
    quotePromoAction(promoCode, "").then(
      (result) => {
        if ("error" in result) {
          settle(null, result.error);
        } else {
          settle(result.quote, null);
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
        setApplied(null);
        setError(null);
      },
      reject: (message) => {
        setApplied(null);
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
