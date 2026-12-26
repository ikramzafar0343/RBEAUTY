"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";

import { IconArrowLeft } from "@/components/icons/icons";
import { leaveCardPaymentAction } from "@/features/checkout/leave-card-payment-action";
import { loadStripe, type StripeElements, type StripeInstance } from "@/features/checkout/stripe-js";
import { actionFailureMessage } from "@/lib/action-failure";

type Status = "loading" | "ready" | "paying" | "error";

/**
 * Stripe Payment Element (cards only) on our own checkout page. The amount comes from the server's
 * PaymentIntent; the order is marked paid only when Stripe confirms it server-side.
 */
export function CardPaymentForm({
  orderNumber,
  clientSecret,
  publishableKey,
  amountLabel,
}: {
  orderNumber: string;
  clientSecret: string;
  publishableKey: string;
  amountLabel: string;
}) {
  const router = useRouter();
  const mountRef = useRef<HTMLDivElement>(null);
  const stripeRef = useRef<{ stripe: StripeInstance; elements: StripeElements } | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [leaving, startLeaving] = useTransition();
  const confirmationPath = `/order-confirmation/${encodeURIComponent(orderNumber)}`;

  useEffect(() => {
    let disposed = false;
    let element: { destroy: () => void } | null = null;
    loadStripe(publishableKey)
      .then((stripe) => {
        if (disposed || !mountRef.current) {
          return;
        }
        const elements = stripe.elements({
          clientSecret,
          // The card form runs in Stripe's iframe, so it loads Outfit (approved brand fallback) itself.
          fonts: [{ cssSrc: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500&display=swap" }],
          appearance: {
            theme: "stripe",
            variables: { colorPrimary: "#111111", fontFamily: "Outfit, sans-serif", borderRadius: "0px" },
          },
        });
        const payment = elements.create("payment", {
          layout: "tabs",
          wallets: { applePay: "never", googlePay: "never" },
        });
        payment.mount(mountRef.current);
        element = payment;
        stripeRef.current = { stripe, elements };
        setStatus("ready");
      })
      .catch(() => {
        if (!disposed) {
          setStatus("error");
          setMessage("The card form could not load. Check your connection and refresh the page.");
        }
      });
    return () => {
      disposed = true;
      element?.destroy();
    };
  }, [clientSecret, publishableKey]);

  const pay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const current = stripeRef.current;
    if (!current || status === "paying" || leaving) {
      return;
    }
    setStatus("paying");
    setMessage(null);
    const submitted = await current.elements.submit();
    if (submitted.error) {
      setStatus("ready");
      setMessage(submitted.error.message ?? "Check your card details.");
      return;
    }
    const result = await current.stripe.confirmPayment({
      elements: current.elements,
      confirmParams: { return_url: `${window.location.origin}${confirmationPath}` },
      redirect: "if_required",
    });
    if (result.error) {
      setStatus("ready");
      setMessage(result.error.message ?? "Your card was not charged. Try again or use another card.");
      return;
    }
    router.replace(confirmationPath);
  };

  const leave = (destination: "checkout" | "cancelled") => {
    setMessage(null);
    startLeaving(async () => {
      try {
        setMessage((await leaveCardPaymentAction(orderNumber, destination)).error);
      } catch (error) {
        setMessage(actionFailureMessage(error, "We could not cancel the order. Check your connection and try again."));
      }
    });
  };
  const locked = leaving || status === "paying";

  return (
    <>
      <button type="button" className="back-link" onClick={() => leave("checkout")} disabled={locked}>
        <IconArrowLeft />
        Back to checkout
      </button>
      <form className="checkout-card-step" onSubmit={pay} aria-busy={status === "loading" || locked}>
        <div ref={mountRef} className="checkout-card-element" />
        {status === "loading" ? <p className="checkout-card-status">Loading secure card form…</p> : null}
        {message ? (
          <p className="auth-form-error" role="alert">
            {message}
          </p>
        ) : null}
        <button
          type="submit"
          className="luxury-button-solid checkout-submit"
          disabled={status !== "ready" || leaving}
          aria-disabled={status !== "ready" || leaving}
        >
          {status === "paying" ? "Processing payment…" : `Pay ${amountLabel}`}
        </button>
        <button type="button" className="luxury-button-outline checkout-cancel" onClick={() => leave("cancelled")} disabled={locked}>
          {leaving ? "Cancelling order…" : "Cancel order"}
        </button>
        <p className="checkout-card-status">
          Going back or cancelling releases this order and returns your items to your bag. Nothing is charged.
        </p>
        <p className="checkout-card-status">Payments are processed by Stripe. Your card details never reach our servers.</p>
      </form>
    </>
  );
}
