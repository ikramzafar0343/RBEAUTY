"use client";

import type { ReactNode } from "react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { checkoutAction, type CheckoutActionState } from "@/features/checkout/actions";

type State = CheckoutActionState;

function PlaceOrderButton({ card }: { card: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="luxury-button-solid checkout-submit" disabled={pending} aria-disabled={pending}>
      {pending ? "Placing order..." : card ? "Continue to card payment" : "Place cash-on-delivery order"}
    </button>
  );
}

function Field({
  label,
  name,
  error,
  className,
  children,
}: {
  label: string;
  name: string;
  error?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  const errorId = `${name}-error`;
  return (
    <label className={className ?? "checkout-field"} htmlFor={name}>
      <span className="checkout-label">{label}</span>
      {children}
      {error ? (
        <span id={errorId} className="checkout-field-error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

/**
 * `idempotencyKey` is minted once per checkout page render and held in state, so every
 * retry or double-submit of this form sends the same key (team contract #2).
 */
export function CheckoutForm({
  idempotencyKey,
  methods,
  prefill,
}: {
  idempotencyKey: string;
  methods: { card: boolean; cod: boolean };
  /** A signed-in shopper's name, email and default address; what they typed wins after a failed submit. */
  prefill?: Partial<Record<"fullName" | "email" | "phone" | "address" | "city" | "postalCode", string>> | undefined;
}) {
  const [intentKey] = useState(idempotencyKey);
  const [method, setMethod] = useState<"online" | "cod">(methods.card ? "online" : "cod");
  const [state, action] = useActionState(async (_prev: State, formData: FormData) => {
    return checkoutAction(formData);
  }, {});
  const fields = state.fields ?? {};
  const values: State["values"] = state.values ?? prefill;

  return (
    <form
      id="checkout-form"
      key={state.error ? `checkout-error-${state.error}` : "checkout"}
      action={action}
      className="checkout-form"
      noValidate
    >
      <input type="hidden" name="idempotencyKey" value={intentKey} />
      <section className="checkout-section">
        <h2 className="checkout-section-title">Contact</h2>
        <div className="checkout-fields">
          <Field label="Full name" name="fullName" error={fields.fullName} className="checkout-field checkout-field--full">
            <input
              id="fullName"
              name="fullName"
              defaultValue={values?.fullName ?? ""}
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              placeholder="e.g. Ahmed Khan"
              className="checkout-input"
              aria-invalid={Boolean(fields.fullName)}
              aria-describedby={fields.fullName ? "fullName-error" : undefined}
            />
          </Field>
          <Field label="Email" name="email" error={fields.email}>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={values?.email ?? ""}
              required
              maxLength={254}
              autoComplete="email"
              inputMode="email"
              placeholder="you@email.com"
              className="checkout-input"
              aria-invalid={Boolean(fields.email)}
              aria-describedby={fields.email ? "email-error" : undefined}
            />
          </Field>
          <Field label="Phone" name="phone" error={fields.phone}>
            <input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={values?.phone ?? ""}
              required
              minLength={7}
              maxLength={24}
              autoComplete="tel"
              inputMode="tel"
              placeholder="03xx xxxxxxx"
              className="checkout-input"
              aria-invalid={Boolean(fields.phone)}
              aria-describedby={fields.phone ? "phone-error" : undefined}
            />
          </Field>
        </div>
      </section>

      <section className="checkout-section">
        <h2 className="checkout-section-title">Delivery</h2>
        <div className="checkout-fields">
          <Field label="Street address" name="address" error={fields.address} className="checkout-field checkout-field--full">
            <input
              id="address"
              name="address"
              defaultValue={values?.address ?? ""}
              required
              minLength={8}
              maxLength={300}
              autoComplete="street-address"
              placeholder="House 12, Street 5, Gulberg III"
              className="checkout-input"
              aria-invalid={Boolean(fields.address)}
              aria-describedby={fields.address ? "address-error" : undefined}
            />
          </Field>
          <Field label="City" name="city" error={fields.city}>
            <input
              id="city"
              name="city"
              defaultValue={values?.city ?? ""}
              required
              minLength={2}
              maxLength={80}
              autoComplete="address-level2"
              placeholder="Lahore"
              className="checkout-input"
              aria-invalid={Boolean(fields.city)}
              aria-describedby={fields.city ? "city-error" : undefined}
            />
          </Field>
          <Field label="Postal code" name="postalCode" error={fields.postalCode}>
            <input
              id="postalCode"
              name="postalCode"
              defaultValue={values?.postalCode ?? ""}
              required
              minLength={3}
              maxLength={12}
              autoComplete="postal-code"
              inputMode="numeric"
              placeholder="54000"
              className="checkout-input"
              aria-invalid={Boolean(fields.postalCode)}
              aria-describedby={fields.postalCode ? "postalCode-error" : undefined}
            />
          </Field>
        </div>
      </section>

      <section className="checkout-section">
        <h2 className="checkout-section-title">Payment</h2>
        <Field label="Promo code" name="promoCode" error={fields.promoCode}>
          <input
            id="promoCode"
            name="promoCode"
            defaultValue={values?.promoCode ?? ""}
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            placeholder="Optional"
            className="checkout-input"
            aria-invalid={Boolean(fields.promoCode)}
            aria-describedby={fields.promoCode ? "promoCode-error" : undefined}
          />
        </Field>
        <fieldset className="checkout-payment-methods mt-4">
          <legend className="checkout-label">How do you want to pay?</legend>
          {methods.card ? (
            <label className="checkout-payment-option">
              <input
                type="radio"
                name="paymentMethod"
                value="online"
                checked={method === "online"}
                onChange={() => setMethod("online")}
              />
              <span>Card — pay securely by card in USD on the next step (powered by Stripe).</span>
            </label>
          ) : null}
          {methods.cod ? (
            <label className="checkout-payment-option">
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={method === "cod"}
                onChange={() => setMethod("cod")}
              />
              <span>Cash on delivery — pay the courier when your order arrives. No card is charged online.</span>
            </label>
          ) : null}
        </fieldset>
        {state.error ? (
          <p className="auth-form-error mt-3" role="alert">
            {state.error}
          </p>
        ) : null}
        <PlaceOrderButton card={method === "online"} />
      </section>
      <div className="checkout-honeypot" aria-hidden="true">
        <label htmlFor="hp_url">Leave blank</label>
        <input id="hp_url" name="hp_url" type="text" tabIndex={-1} autoComplete="off" />
      </div>
    </form>
  );
}
