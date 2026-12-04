"use client";

import { useId } from "react";

import { currencyOptionLabel, currencySymbol, formatMoney, STORE_CURRENCIES } from "@/constants/commerce";
import { AffixInput, Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";

import { MediaField } from "../fields/MediaField";
import { SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import type { SectionEditorProps } from "../model/editorState";

export function PagesSettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Page copy">
        <TextAreaField label="About page" value={content.aboutCopy} rows={5} onChange={(v) => setContent("aboutCopy", v)} />
        <TextAreaField
          label="Contact page intro"
          value={content.contactLead}
          rows={3}
          onChange={(v) => setContent("contactLead", v)}
        />
      </SettingsGroup>
      <SettingsGroup title="Sign-in pages" description="The photo beside each sign-in form.">
        <MediaField label="Customer sign-in" value={content.authLoginSrc} aspect="aspect-[4/5]" onChange={(src) => setContent("authLoginSrc", src)} />
        <MediaField
          label="Create account"
          value={content.authRegisterSrc}
          aspect="aspect-[4/5]"
          onChange={(src) => setContent("authRegisterSrc", src)}
        />
        <MediaField label="Admin sign-in" value={content.authAdminSrc} aspect="aspect-[4/5]" onChange={(src) => setContent("authAdminSrc", src)} />
      </SettingsGroup>
    </>
  );
}

/** Keep typed numbers inside what the draft accepts, so autosave never stalls on a validation error. */
function clampNumber(value: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
}

function MoneyField({
  label,
  value,
  currency,
  hint,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  currency: string;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <AffixInput
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        prefix={currencySymbol(currency)}
        value={Number.isFinite(value) ? value : 0}
        disabled={disabled}
        onChange={(event) => onChange(clampNumber(event.target.valueAsNumber, 9_999_999))}
      />
    </Field>
  );
}

export function CheckoutSettings({ document, setCommerce }: SectionEditorProps) {
  const commerce = document.commerce;
  const currencyId = useId();
  const taxRateId = useId();
  return (
    <>
      <SettingsGroup title="Currency">
        <Field
          label="Store currency"
          htmlFor={currencyId}
          hint={`Prices stay as entered; changing currency does not convert them. Example: ${formatMoney(1234.5, commerce.currency)}`}
        >
          <Select id={currencyId} value={commerce.currency} onChange={(event) => setCommerce({ currency: event.target.value })}>
            {STORE_CURRENCIES.map((item) => (
              <option key={item.code} value={item.code}>
                {currencyOptionLabel(item.code)}
              </option>
            ))}
          </Select>
        </Field>
      </SettingsGroup>
      <SettingsGroup title="Shipping">
        <MoneyField
          label="Standard shipping fee"
          value={commerce.standardShippingFee}
          currency={commerce.currency}
          onChange={(standardShippingFee) => setCommerce({ standardShippingFee })}
        />
        <Switch
          id="free-shipping-enabled"
          checked={commerce.freeShippingEnabled}
          label="Free shipping over a minimum"
          onCheckedChange={(freeShippingEnabled) => setCommerce({ freeShippingEnabled })}
        />
        <MoneyField
          label="Free shipping minimum"
          value={commerce.freeShippingThreshold}
          currency={commerce.currency}
          disabled={!commerce.freeShippingEnabled}
          hint="Orders at or above this subtotal ship free."
          onChange={(freeShippingThreshold) => setCommerce({ freeShippingThreshold })}
        />
      </SettingsGroup>
      <SettingsGroup title="Tax">
        <Switch
          id="tax-enabled"
          checked={commerce.taxEnabled}
          label="Charge tax at checkout"
          onCheckedChange={(taxEnabled) => setCommerce({ taxEnabled })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Rate" htmlFor={taxRateId}>
            <AffixInput
              id={taxRateId}
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step="0.01"
              suffix="%"
              value={commerce.taxRate}
              disabled={!commerce.taxEnabled}
              onChange={(event) =>
                setCommerce({ taxRate: clampNumber(event.target.valueAsNumber, 100) })
              }
            />
          </Field>
          <TextField
            label="Label on receipts"
            value={commerce.taxLabel}
            maxLength={40}
            onChange={(taxLabel) => setCommerce({ taxLabel })}
          />
        </div>
      </SettingsGroup>
    </>
  );
}
