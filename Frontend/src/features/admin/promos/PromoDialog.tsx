"use client";

import { Pencil, Plus, Shuffle } from "lucide-react";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import { currencySymbol } from "@/constants/commerce";
import { Button } from "@/features/admin/ui/Button";
import { Dialog } from "@/features/admin/ui/Dialog";
import { AffixInput, Field, Input, Select } from "@/features/admin/ui/Field";
import { actionFailureMessage } from "@/lib/action-failure";
import type { PromoRow } from "@/lib/api/promo";

import { savePromoAction } from "./actions";
import { EMPTY_PROMO, type PromoFormValues, toPromoForm, toPromoInput } from "./promoForm";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

/** Creates a discount code, or edits `promo`. */
export function PromoDialog({ currency, promo }: { currency: string; promo?: PromoRow | undefined }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<PromoFormValues>(EMPTY_PROMO);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [version, setVersion] = useState(0);
  const [pending, startTransition] = useTransition();
  const symbol = currencySymbol(currency);
  const fixed = values.discountType === DISCOUNT_TYPES.FIXED;
  const set = (patch: Partial<PromoFormValues>) => setValues((current) => ({ ...current, ...patch }));

  const openDialog = () => {
    setVersion(promo?.version ?? 0);
    setValues(promo ? toPromoForm(promo) : EMPTY_PROMO);
    setErrors({});
    setOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    startTransition(async () => {
      try {
        const result = await savePromoAction(promo ? { id: promo.id, version } : null, toPromoInput(values));
        if (result.ok) {
          toast.success(`Discount ${result.data.code} ${promo ? "saved" : "created"}`);
          setOpen(false);
          return;
        }
        setErrors(result.fields ?? {});
        if (result.fields) {
          requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        toast.error(actionFailureMessage(error, "The discount was not saved. Check your connection and try again."));
      }
    });
  };

  /** Field frame and the matching aria attributes of its control. */
  const field = (name: keyof PromoFormValues, label: string, control: (aria: object) => ReactNode, hint?: string) => {
    const id = `promo-${name}`;
    const error = errors[name];
    const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
    return (
      <Field label={label} htmlFor={id} hint={hint} error={error}>
        {control({ id, "aria-invalid": error ? true : undefined, "aria-describedby": described })}
      </Field>
    );
  };
  const wholeNumber = (value: string) => value.replace(/\D/g, "");
  const decimal = (value: string) => value.replace(/[^\d.]/g, "");

  return (
    <>
      {promo ? (
        <Button variant="ghost" size="icon" onClick={openDialog} aria-label={`Edit ${promo.code}`}>
          <Pencil aria-hidden="true" />
        </Button>
      ) : (
        <Button variant="primary" onClick={openDialog}>
          <Plus aria-hidden="true" />
          Create discount
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={promo ? `Edit ${promo.code}` : "Create discount code"}
        description={promo ? "Orders already placed keep the discount they were given." : "Customers enter the code at checkout."}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {field("code", "Code", (aria) => (
            <div className="flex gap-2">
              <Input
                {...aria}
                value={values.code}
                onChange={(event) => set({ code: event.target.value.toUpperCase().replace(/\s+/g, "") })}
                placeholder="e.g. FADE25"
                maxLength={40}
                autoComplete="off"
                className="font-mono uppercase"
              />
              <Button variant="secondary" onClick={() => set({ code: randomCode() })}>
                <Shuffle aria-hidden="true" />
                Generate
              </Button>
            </div>
          ))}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("discountType", "Discount type", (aria) => (
              <Select
                {...aria}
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
            ))}
            {field("amount", "Value", (aria) => (
              <AffixInput
                {...aria}
                inputMode="decimal"
                {...(fixed ? { prefix: symbol } : { suffix: "%" })}
                value={values.amount}
                onChange={(event) => set({ amount: decimal(event.target.value) })}
                placeholder={fixed ? "5.50" : "10"}
              />
            ))}
          </div>
          {field(
            "minSubtotal",
            "Minimum order subtotal",
            (aria) => (
              <AffixInput
                {...aria}
                prefix={symbol}
                inputMode="decimal"
                value={values.minSubtotal}
                onChange={(event) => set({ minSubtotal: decimal(event.target.value) })}
              />
            ),
            "Leave empty for no minimum.",
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("startsOn", "First day", (aria) => (
              <Input {...aria} type="date" value={values.startsOn} onChange={(event) => set({ startsOn: event.target.value })} />
            ))}
            {field("endsOn", "Last day", (aria) => (
              <Input {...aria} type="date" value={values.endsOn} onChange={(event) => set({ endsOn: event.target.value })} />
            ))}
          </div>
          <p className="-mt-2 text-[12.5px] text-(--a-fg-3)">
            Leave empty for no start or end. Days are in US Eastern time; the code works until the end of the last day.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "maxUses",
              "Total uses",
              (aria) => (
                <Input
                  {...aria}
                  inputMode="numeric"
                  value={values.maxUses}
                  onChange={(event) => set({ maxUses: wholeNumber(event.target.value) })}
                />
              ),
              promo && promo.used_count > 0 ? `Used ${promo.used_count} so far. Empty: no limit.` : "Empty: no limit.",
            )}
            {field(
              "maxUsesPerCustomer",
              "Uses per customer",
              (aria) => (
                <Input
                  {...aria}
                  inputMode="numeric"
                  value={values.maxUsesPerCustomer}
                  onChange={(event) => set({ maxUsesPerCustomer: wholeNumber(event.target.value) })}
                />
              ),
              "Counted by email address.",
            )}
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
              {pending ? "Saving…" : promo ? "Save changes" : "Create discount"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
