"use client";

import { useId } from "react";

export type CancelChoice = "refund" | "keep";

/** Part of the cancel dialog for an order that holds a card payment: what happens to the money. */
export function CancelRefundChoice({
  amount,
  offerRefund,
  canRefund,
  choice,
  onChange,
  disabled,
}: {
  amount: string;
  offerRefund: boolean;
  canRefund: boolean;
  choice: CancelChoice;
  onChange: (choice: CancelChoice) => void;
  disabled: boolean;
}) {
  const name = useId();
  if (!offerRefund) {
    return (
      <p className="mt-4 rounded-[9px] bg-(--a-warning-soft) px-3.5 py-2.5 text-[13.5px]">
        {canRefund
          ? "A refund of this payment is already waiting for Stripe. Cancelling does not start another one."
          : `The customer paid ${amount} by card. Your account can't refund, so ask an admin to do it after you cancel.`}
      </p>
    );
  }
  const options = [
    { value: "refund", label: `Cancel and refund ${amount} to the card` },
    { value: "keep", label: `Cancel without a refund and keep ${amount}` },
  ] as const;
  return (
    <fieldset className="mt-4 flex flex-col gap-2.5" disabled={disabled}>
      <legend className="mb-2 text-[13.5px] font-medium">The customer paid by card. What should happen to the money?</legend>
      {options.map((option) => (
        <label key={option.value} className="flex items-start gap-2.5 text-[13.5px]">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={choice === option.value}
            onChange={() => onChange(option.value)}
            className="mt-0.5 size-4 shrink-0 accent-(--a-primary)"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
