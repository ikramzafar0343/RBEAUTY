"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { formatMoney } from "@/constants/commerce";
import { refundOrderAction } from "@/features/admin/payments/actions";
import { Button } from "@/features/admin/ui/Button";
import { callAction, moneyOutcomeUnknown } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { Field, Input } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { type RefundAttempt, refundAttemptFor } from "./refundKey";

/** Dollars with at most 2 decimals; null for anything else. */
function parseAmount(text: string): number | null {
  const value = /^\d+(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : Number.NaN;
  return value > 0 ? value : null;
}

/**
 * Full or partial Stripe refund, confirmed with its amount. The request key makes a double click or a
 * retry after a timeout the same refund; a refusal by Stripe is final, so the next try gets a new key.
 * The parent remounts the form (key = maxAmount) when the refundable amount changes.
 */
export function RefundForm({ orderId, maxAmount, currency }: { orderId: string; maxAmount: number; currency: string }) {
  const id = useId();
  const [amount, setAmount] = useState(maxAmount.toFixed(2));
  const [reason, setReason] = useState("");
  /** Last try without a known outcome; null once Stripe refunded or refused. */
  const [attempt, setAttempt] = useState<RefundAttempt | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [confirming, setConfirming] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null || value > maxAmount) {
      setError(`Enter an amount up to ${formatMoney(maxAmount, currency)}, for example 12.50.`);
      return;
    }
    setError(undefined);
    setConfirming(value);
  };

  const refund = () => {
    if (confirming === null) {
      return;
    }
    const current = refundAttemptFor(attempt, confirming, () => crypto.randomUUID());
    setAttempt(current);
    startTransition(async () => {
      const result = await callAction(() => refundOrderAction({ orderId, amount: confirming, reason, requestKey: current.key }), moneyOutcomeUnknown("refund"));
      setConfirming(null);
      if (!result.ok) {
        setError(result.fields?.amount ?? result.error);
        if (result.kind === "validation" || result.kind === "conflict") {
          setAttempt(null);
        } else if (result.kind === "sessionExpired") {
          notifyFailure(result);
        } else {
          // Lasting: a refund that did go through remounts this form, which drops the message above.
          toast.error(`${result.error} Look for ${formatMoney(confirming, currency)} in this order's refund list first.`, { duration: Number.POSITIVE_INFINITY });
        }
        return;
      }
      setAttempt(null);
      const money = formatMoney(result.data.amount, currency);
      toast.success(result.data.status === "succeeded" ? `${money} refunded` : `Stripe has not confirmed the refund of ${money} yet. Reload this page in a few minutes to see the result.`);
    });
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
      <Field label={`Refund amount (${currency})`} htmlFor={`${id}-amount`} error={error} hint={`Up to ${formatMoney(maxAmount, currency)}`}>
        <Input
          id={`${id}-amount`}
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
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
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setConfirming(null);
          }
        }}
        title={`Refund ${formatMoney(confirming ?? 0, currency)}?`}
        description="The money goes back to the customer's card and they get an email. A refund can't be taken back."
        confirmLabel={`Refund ${formatMoney(confirming ?? 0, currency)}`}
        tone="danger"
        pending={pending}
        onConfirm={refund}
      />
    </form>
  );
}
