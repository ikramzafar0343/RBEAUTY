"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const INTERVAL_MS = 3_000;
const MAX_CHECKS = 20;

/** Re-renders the confirmation page while Stripe is still confirming a card payment (up to ~1 min). */
export function PaymentStatusPoller() {
  const router = useRouter();
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    if (checks >= MAX_CHECKS) {
      return;
    }
    const timer = window.setTimeout(() => {
      setChecks((count) => count + 1);
      router.refresh();
    }, INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [checks, router]);

  return (
    <p className="order-confirmation-lead" role="status" aria-live="polite">
      {checks >= MAX_CHECKS
        ? "Your bank is still confirming the payment. We will email you as soon as it is confirmed."
        : "Confirming your payment with your bank…"}
    </p>
  );
}
