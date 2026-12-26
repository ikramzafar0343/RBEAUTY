"use client";

import { useState, useTransition } from "react";

import { leaveCardPaymentAction } from "@/features/checkout/leave-card-payment-action";
import { actionFailureMessage } from "@/lib/action-failure";

/** Puts a cancelled card order's items back into the bag. */
export function ReturnItemsButton({ orderNumber }: { orderNumber: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const restore = () =>
    start(async () => {
      try {
        setError((await leaveCardPaymentAction(orderNumber, "cancelled")).error);
      } catch (cause) {
        setError(actionFailureMessage(cause, "We could not return your items. Check your connection and try again."));
      }
    });
  return (
    <>
      <button type="button" className="luxury-button-solid" onClick={restore} disabled={pending}>
        {pending ? "Returning items…" : "Return items to bag"}
      </button>
      {error ? (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
