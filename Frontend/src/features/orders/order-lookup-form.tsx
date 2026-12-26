"use client";

import { useActionState } from "react";

import { lookupOrderAction, type OrderLookupState } from "@/features/orders/lookup-actions";
import { OrderSummary } from "@/features/orders/order-summary";

export function OrderLookupForm({ currency }: { currency: string }) {
  const [state, action] = useActionState<OrderLookupState, FormData>(lookupOrderAction, {});

  return (
    <div className="space-y-8">
      <form action={action} className="checkout-form space-y-4">
        <label className="auth-field">
          <span className="sr-only">Order number</span>
          <input name="orderNumber" required placeholder="Order number" defaultValue={state.values?.orderNumber ?? ""} className="auth-input" />
        </label>
        <label className="auth-field">
          <span className="sr-only">Email</span>
          <input name="email" type="email" required placeholder="Email used at checkout" defaultValue={state.values?.email ?? ""} className="auth-input" />
        </label>
        {state.error ? <p className="auth-form-error" role="alert">{state.error}</p> : null}
        <button type="submit" className="luxury-button-solid">
          Find order
        </button>
      </form>
      <p className="sr-only" role="status">
        {state.order ? `Order ${state.order.orderNumber} found. Its details are below.` : ""}
      </p>
      {state.order ? (
        <div className="order-confirmation-card">
          <p className="order-confirmation-fallback-label">Order</p>
          <p className="order-confirmation-fallback-id">{state.order.orderNumber}</p>
          <p className="mt-2 text-sm uppercase tracking-[0.14em]">{state.order.status}</p>
          <OrderSummary order={state.order} currency={state.order.currency || currency} />
        </div>
      ) : null}
    </div>
  );
}
