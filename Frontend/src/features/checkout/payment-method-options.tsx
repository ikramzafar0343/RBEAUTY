import type { ReactNode } from "react";

import { IconCard, IconCash, MarkAmex, MarkMastercard, MarkVisa } from "@/components/icons/icons";

export type CheckoutPaymentMethod = "online" | "cod";

function PaymentOption({
  value,
  selected,
  onSelect,
  icon,
  title,
  description,
  marks,
}: {
  value: CheckoutPaymentMethod;
  selected: CheckoutPaymentMethod;
  onSelect: (method: CheckoutPaymentMethod) => void;
  icon: ReactNode;
  title: string;
  description: string;
  marks?: ReactNode;
}) {
  return (
    <label className="checkout-payment-option">
      <input type="radio" name="paymentMethod" value={value} checked={selected === value} onChange={() => onSelect(value)} />
      <span className="checkout-payment-icon">{icon}</span>
      <span className="checkout-payment-text">
        <span className="checkout-payment-title">{title}</span>
        <span className="checkout-payment-description">{description}</span>
      </span>
      {marks}
    </label>
  );
}

/** Radio group for the payment methods the store has switched on. */
export function PaymentMethodOptions({
  methods,
  selected,
  onSelect,
}: {
  methods: { card: boolean; cod: boolean };
  selected: CheckoutPaymentMethod;
  onSelect: (method: CheckoutPaymentMethod) => void;
}) {
  return (
    <fieldset className="checkout-payment-methods mt-4">
      <legend className="checkout-label">How do you want to pay?</legend>
      {methods.card ? (
        <PaymentOption
          value="online"
          selected={selected}
          onSelect={onSelect}
          icon={<IconCard />}
          title="Card"
          description="Pay securely in USD on the next step, powered by Stripe."
          marks={
            <span className="checkout-payment-marks" role="img" aria-label="Visa, Mastercard and American Express accepted">
              <MarkVisa />
              <MarkMastercard />
              <MarkAmex />
            </span>
          }
        />
      ) : null}
      {methods.cod ? (
        <PaymentOption
          value="cod"
          selected={selected}
          onSelect={onSelect}
          icon={<IconCash />}
          title="Cash on delivery"
          description="Pay the courier when your order arrives. Nothing is charged online."
        />
      ) : null}
    </fieldset>
  );
}
