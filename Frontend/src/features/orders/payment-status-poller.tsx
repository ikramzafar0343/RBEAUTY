"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { isPaymentOpenAction } from "@/features/orders/payment-status-actions";

const INTERVAL_MS = 3_000;
const MAX_CHECKS = 20;

/**
 * Asks for the payment state while Stripe is confirming a card payment (up to ~1 min) and re-renders
 * the confirmation page once it is decided. `waiting` and `gaveUp` are what the customer reads.
 */
export function PaymentStatusPoller({
  waiting = "Confirming your payment with your bank…",
  gaveUp = "Your bank is still confirming the payment. We will email you as soon as it is confirmed.",
}: {
  waiting?: string;
  gaveUp?: string;
}) {
  const router = useRouter();
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    if (checks >= MAX_CHECKS) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      // A failed call (offline, new deployment) counts as "still open": the next check asks again.
      const open = await isPaymentOpenAction().catch(() => true);
      if (!active) {
        return;
      }
      if (!open) {
        router.refresh();
      }
      setChecks((count) => count + 1);
    }, INTERVAL_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [checks, router]);

  return (
    <p className="order-confirmation-lead" role="status" aria-live="polite">
      {checks >= MAX_CHECKS ? gaveUp : waiting}
    </p>
  );
}
