"use client";

import { type RefObject, useState } from "react";

import { controlProps, FieldShell } from "@/components/forms/text-field";
import { formatMoney } from "@/constants/storefront";
import { useCheckoutPricing } from "@/features/checkout/checkout-pricing";

/** The email typed so far; a code can be limited per customer. */
export function typedEmail(form: HTMLFormElement | null): string {
  const field = form?.elements.namedItem("email");
  return field instanceof HTMLInputElement ? field.value : "";
}

/** Promo code with Apply / Remove. The one button stays in place, so keyboard focus is never lost. */
export function PromoCodeField({
  form,
  initialCode,
  value,
  onChange,
}: {
  form: RefObject<HTMLFormElement | null>;
  initialCode: string;
  value: string | null;
  onChange: (code: string) => void;
}) {
  const { promo, pending, error, currency, apply, remove } = useCheckoutPricing();
  const [emptyError, setEmptyError] = useState<string | null>(null);
  const typed = value ?? initialCode;
  const frame = { theme: "checkout" as const, name: "promoCode", label: "Promo code (optional)", error: error ?? emptyError ?? undefined };

  const toggle = () => {
    if (pending) {
      return;
    }
    if (promo) {
      remove();
      onChange("");
      return;
    }
    const code = typed.trim();
    setEmptyError(code ? null : "Enter a code first.");
    if (code) {
      void apply(code, typedEmail(form.current));
    }
  };

  return (
    <div>
      <FieldShell {...frame}>
        <div className="checkout-promo">
          <input
            {...controlProps(frame)}
            value={promo ? promo.code : typed}
            readOnly={Boolean(promo) || pending}
            onChange={(event) => {
              setEmptyError(null);
              onChange(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (!promo) {
                  toggle();
                }
              }
            }}
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button type="button" className="luxury-button-outline checkout-promo-button" onClick={toggle} aria-disabled={pending}>
            {pending ? "Checking…" : promo ? "Remove" : "Apply"}
          </button>
        </div>
      </FieldShell>
      <p className="checkout-promo-status" role="status">
        {promo && !pending ? `${promo.code} applied. You save ${formatMoney(promo.discount, currency)}.` : null}
      </p>
    </div>
  );
}
