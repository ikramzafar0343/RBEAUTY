"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { refundOrderAction } from "@/features/admin/payments/actions";
import { Button } from "@/features/admin/ui/Button";
import { Field, Input } from "@/features/admin/ui/Field";

/**
 * Full or partial Stripe refund. One request key per form instance makes a double click or a retry
 * after a timeout safe; a new key is minted only after a refund went through.
 */
export function RefundForm({ orderId, maxAmount, currency }: { orderId: string; maxAmount: number; currency: string }) {
  const id = useId();
  const [amount, setAmount] = useState(maxAmount.toFixed(2));
  const [reason, setReason] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || value > maxAmount) {
      setError(`Enter an amount up to ${maxAmount.toFixed(2)} ${currency}.`);
      return;
    }
    startTransition(async () => {
      const result = await refundOrderAction({ orderId, amount: value, reason, requestKey });
      if (!result.ok) {
        setError(result.fields?.amount ?? result.error);
        return;
      }
      setError(undefined);
      setRequestKey(crypto.randomUUID());
      toast.success(result.data.status === "succeeded" ? "Refund sent" : "Refund requested; Stripe is processing it");
    });
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <Field label={`Refund amount (${currency})`} htmlFor={`${id}-amount`} error={error} hint={`Up to ${maxAmount.toFixed(2)}`}>
        <Input
          id={`${id}-amount`}
          inputMode="decimal"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setRequestKey(crypto.randomUUID());
          }}
        />
      </Field>
      <Field label="Reason (internal)" htmlFor={`${id}-reason`} optional>
        <Input id={`${id}-reason`} value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Refunding…" : "Refund"}
        </Button>
      </div>
    </form>
  );
}
