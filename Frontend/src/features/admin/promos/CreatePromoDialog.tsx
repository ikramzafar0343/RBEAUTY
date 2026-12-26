"use client";

import { Plus, Shuffle } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { DISCOUNT_TYPES, type DiscountType } from "@/constants/catalog";
import { currencySymbol } from "@/constants/commerce";
import { Button } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { Dialog } from "@/features/admin/ui/Dialog";
import { AffixInput, Field, Input, Select } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { createPromoAction } from "./actions";

const EMPTY = { code: "", discountType: DISCOUNT_TYPES.PERCENTAGE as DiscountType, amount: "", minSubtotal: "" };
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

export function CreatePromoDialog({ currency }: { currency: string }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [pending, startTransition] = useTransition();
  const symbol = currencySymbol(currency);
  const set = (patch: Partial<typeof EMPTY>) => setValues((current) => ({ ...current, ...patch }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => createPromoAction({
        code: values.code,
        discountType: values.discountType,
        amount: values.amount === "" ? 0 : Number(values.amount),
        minSubtotal: Number(values.minSubtotal || 0),
      }), checkListFirst("the discount list"));
      if (result.ok) {
        toast.success(`Discount ${result.data.code} created`);
        setValues(EMPTY);
        setErrors({});
        setOpen(false);
        return;
      }
      setErrors(result.fields ?? {});
      if (!result.fields) {
        notifyFailure(result);
      }
    });
  };

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        Create discount
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title="Create discount code"
        description="Customers enter the code at checkout."
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Field label="Code" htmlFor="promo-code" error={errors.code}>
            <div className="flex gap-2">
              <Input
                id="promo-code"
                value={values.code}
                onChange={(event) => set({ code: event.target.value.toUpperCase().replace(/\s+/g, "") })}
                placeholder="e.g. EID25"
                maxLength={40}
                autoComplete="off"
                className="font-mono uppercase"
                aria-invalid={Boolean(errors.code) || undefined}
              />
              <Button variant="secondary" onClick={() => set({ code: randomCode() })}>
                <Shuffle aria-hidden="true" />
                Generate
              </Button>
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Discount type" htmlFor="promo-type">
              <Select
                id="promo-type"
                value={values.discountType}
                onChange={(event) =>
                  set({
                    discountType:
                      event.target.value === DISCOUNT_TYPES.FIXED ? DISCOUNT_TYPES.FIXED : DISCOUNT_TYPES.PERCENTAGE,
                  })
                }
              >
                <option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</option>
                <option value={DISCOUNT_TYPES.FIXED}>Fixed amount</option>
              </Select>
            </Field>
            <Field label="Value" htmlFor="promo-amount" error={errors.amount}>
              <AffixInput
                id="promo-amount"
                inputMode="numeric"
                {...(values.discountType === DISCOUNT_TYPES.FIXED ? { prefix: symbol } : { suffix: "%" })}
                value={values.amount}
                onChange={(event) => set({ amount: event.target.value.replace(/[^\d]/g, "") })}
                placeholder={values.discountType === DISCOUNT_TYPES.FIXED ? "500" : "10"}
                aria-invalid={Boolean(errors.amount) || undefined}
              />
            </Field>
          </div>
          <Field
            label="Minimum order subtotal"
            htmlFor="promo-minimum"
            optional
            hint="Leave empty for no minimum."
            error={errors.minSubtotal}
          >
            <AffixInput
              id="promo-minimum"
              prefix={symbol}
              inputMode="decimal"
              value={values.minSubtotal}
              onChange={(event) => set({ minSubtotal: event.target.value.replace(/[^\d.]/g, "") })}
              placeholder="0"
            />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
              {pending ? "Creating…" : "Create discount"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
