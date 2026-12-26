"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useRef, useState, useSyncExternalStore, useTransition } from "react";

import { AddressFields, type DeliveryFieldName, PhoneField } from "@/components/forms/delivery-fields";
import { TextField } from "@/components/forms/text-field";
import { useFocusFirstError } from "@/components/forms/use-focus-first-error";
import { checkoutAction, type CheckoutActionState } from "@/features/checkout/actions";
import {
  closeIntent,
  isOrderUnconfirmed,
  openIntent,
  subscribeIntent,
  UNCERTAIN_ORDER_MESSAGE,
  UNCONFIRMED_ORDER_NOTE,
} from "@/features/checkout/checkout-intent";
import { useCheckoutPricing } from "@/features/checkout/checkout-pricing";
import { type CheckoutPaymentMethod, PaymentMethodOptions } from "@/features/checkout/payment-method-options";
import { PromoCodeField, typedEmail } from "@/features/checkout/promo-code-field";
import { isOutdatedPage, OUTDATED_PAGE_MESSAGE } from "@/lib/action-failure";

const isUnconfirmedNow = () => isOrderUnconfirmed();

export type CheckoutPrefill = Partial<Record<DeliveryFieldName | "email", string | null>> & { promoCode?: string };

/**
 * Sends the order. The intent closes only when the shopper gets to see the order (redirect) or is told it
 * exists; without an answer it stays open, so pressing the button again returns the same order.
 */
async function placeOrder(formData: FormData, freshKey: string): Promise<CheckoutActionState> {
  const intent = openIntent(freshKey);
  formData.set("idempotencyKey", intent.key);
  let result: CheckoutActionState;
  try {
    result = await checkoutAction(formData);
  } catch (error) {
    try {
      unstable_rethrow(error);
    } catch (navigation) {
      // The success redirect.
      closeIntent();
      throw navigation;
    }
    if (isOutdatedPage(error)) {
      intent.settle();
      return { error: OUTDATED_PAGE_MESSAGE };
    }
    return { error: UNCERTAIN_ORDER_MESSAGE, uncertain: true };
  }
  if (result.keyUsed) {
    closeIntent();
  } else if (!result.uncertain) {
    intent.settle();
  }
  return result;
}

/**
 * `idempotencyKey` is minted once per checkout page render and held in state, so every
 * retry or double-submit of this form sends the same key (team contract #2).
 */
export function CheckoutForm({
  idempotencyKey,
  methods,
  prefill,
  blocked,
}: {
  idempotencyKey: string;
  methods: { card: boolean; cod: boolean };
  /** A signed-in shopper's saved details, or those of the order they came back from. */
  prefill?: CheckoutPrefill | undefined;
  /** The bag holds an item that cannot be ordered (marked in the order summary). */
  blocked: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [intentKey] = useState(idempotencyKey);
  const [method, setMethod] = useState<CheckoutPaymentMethod>(methods.card ? "online" : "cod");
  const [promoText, setPromoText] = useState<string | null>(null);
  const [state, setState] = useState<CheckoutActionState>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const unconfirmed = useSyncExternalStore(subscribeIntent, isUnconfirmedNow, () => false);
  const pricing = useCheckoutPricing();
  useFocusFirstError(formRef, state);
  const errors = state.fields ?? {};
  // While an order may exist, the button must stay usable: its own stock can make the bag look sold out.
  const stopped = blocked && !unconfirmed;
  const locked = pending || pricing.pending || stopped || Boolean(state.keyUsed);

  const submit = (formData: FormData) => {
    if (locked) {
      return;
    }
    setNotice(null);
    startTransition(async () => {
      const typedCode = (promoText ?? prefill?.promoCode ?? "").trim();
      if (typedCode && !pricing.promo) {
        // A code was typed but not applied: show the new total before anything is ordered.
        const accepted = await pricing.apply(typedCode, typedEmail(formRef.current));
        setState({});
        setNotice(
          accepted
            ? "Your code is applied. Check the new total, then place your order."
            : "Your order was not placed. Remove the code to order without it.",
        );
        return;
      }
      formData.set("promoCode", pricing.promo?.code ?? "");
      formData.set("expectedTotal", String(pricing.totals.total));
      const result = await placeOrder(formData, intentKey);
      if (result.fields?.promoCode) {
        pricing.reject(result.fields.promoCode);
        setNotice("Your order was not placed. Remove the code to order without it.");
      } else if (result.repriced && pricing.promo) {
        await pricing.apply(pricing.promo.code, typedEmail(formRef.current));
      }
      setState(result);
    });
  };

  // Not left to `action`: React clears the form after an action, and what was typed must survive a refusal.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(new FormData(event.currentTarget));
  };

  return (
    <form ref={formRef} id="checkout-form" action={submit} onSubmit={handleSubmit} className="checkout-form" noValidate>
      <section className="checkout-section">
        <h2 className="checkout-section-title">Contact</h2>
        <div className="checkout-fields">
          <TextField
            theme="checkout"
            label="Full name"
            name="fullName"
            error={errors.fullName}
            wide
            autoComplete="name"
            required
            maxLength={120}
            defaultValue={prefill?.fullName ?? ""}
          />
          <TextField
            theme="checkout"
            label="Email"
            name="email"
            error={errors.email}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            defaultValue={prefill?.email ?? ""}
            placeholder="you@email.com"
          />
          <PhoneField theme="checkout" values={prefill} errors={errors} />
        </div>
      </section>

      <section className="checkout-section">
        <h2 className="checkout-section-title">Delivery</h2>
        <div className="checkout-fields">
          <AddressFields theme="checkout" values={prefill} errors={errors} />
        </div>
      </section>

      <section className="checkout-section">
        <h2 className="checkout-section-title">Payment</h2>
        <PromoCodeField form={formRef} initialCode={prefill?.promoCode ?? ""} value={promoText} onChange={setPromoText} />
        <PaymentMethodOptions methods={methods} selected={method} onSelect={setMethod} />
        {state.error ? (
          <p className="auth-form-error checkout-form-error" role="alert">
            {state.error}
          </p>
        ) : null}
        {unconfirmed && !pending && !state.uncertain ? (
          <p className="auth-form-error checkout-form-error" role="status">
            {UNCONFIRMED_ORDER_NOTE}
          </p>
        ) : null}
        {stopped ? (
          <p className="auth-form-error checkout-form-error" role="status">
            Your bag has an item that can&apos;t be ordered as it is. See the order summary.
          </p>
        ) : null}
        <p className="checkout-promo-status" role="status">
          {notice}
        </p>
        <button type="submit" className="luxury-button-solid checkout-submit" disabled={locked} aria-busy={pending}>
          {pending ? "Placing order..." : method === "online" ? "Continue to card payment" : "Place cash-on-delivery order"}
        </button>
      </section>
      <div className="checkout-honeypot" aria-hidden="true">
        <label htmlFor="hp_url">Leave blank</label>
        <input id="hp_url" name="hp_url" type="text" tabIndex={-1} autoComplete="off" />
      </div>
    </form>
  );
}
