"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

import { PRODUCT_VOLUME_OPTIONS } from "@/constants/catalog";
import { Button } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ColorInput } from "@/features/admin/ui/ColorInput";
import { Field, Input } from "@/features/admin/ui/Field";
import { cn } from "@/lib/cn";

import type { ProductSectionProps } from "../model/productDraft";

const chip =
  "inline-flex h-8 min-w-10 items-center justify-center gap-1 rounded-[8px] border px-3 text-[13px] font-medium transition-colors";

function SizePicker({ sizes, onChange }: { sizes: string[]; onChange: (sizes: string[]) => void }) {
  const [custom, setCustom] = useState("");
  const options = [...PRODUCT_VOLUME_OPTIONS, ...sizes.filter((size) => !(PRODUCT_VOLUME_OPTIONS as readonly string[]).includes(size))];
  const toggle = (size: string) =>
    onChange(sizes.includes(size) ? sizes.filter((item) => item !== size) : [...sizes, size]);
  const addCustom = () => {
    const value = custom.trim();
    if (value && !sizes.includes(value)) {
      onChange([...sizes, value]);
    }
    setCustom("");
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Available sizes">
        {options.map((size) => {
          const selected = sizes.includes(size);
          return (
            <button
              key={size}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(size)}
              className={cn(
                chip,
                selected
                  ? "border-(--a-primary) bg-(--a-primary) text-white"
                  : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg-2) hover:bg-(--a-hover)",
              )}
            >
              {size}
            </button>
          );
        })}
      </div>
      <div className="flex max-w-xs gap-2">
        <Input
          aria-label="Other size"
          value={custom}
          maxLength={40}
          placeholder="Other size, e.g. 42R"
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addCustom();
            }
          }}
        />
        <Button variant="secondary" onClick={addCustom} disabled={!custom.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function InventorySection({ draft, errors, update, sku }: ProductSectionProps & { sku: string | null }) {
  return (
    <Card aria-labelledby="product-inventory-heading">
      <CardHeader id="product-inventory-heading" title="Inventory" />
      <CardBody className="grid gap-4 sm:grid-cols-2">
        <Field label="Quantity in stock" htmlFor="product-stock" error={errors.stock}>
          <Input
            id="product-stock"
            inputMode="numeric"
            value={draft.stock}
            onChange={(event) => update("stock", event.target.value.replace(/[^\d]/g, ""))}
            className="tabular-nums"
            aria-invalid={Boolean(errors.stock) || undefined}
          />
        </Field>
        <Field label="SKU" htmlFor="product-sku" hint={sku ? "Assigned when the product was created." : "Generated automatically when you save."}>
          <Input id="product-sku" value={sku ?? ""} placeholder="Auto" readOnly disabled />
        </Field>
      </CardBody>
    </Card>
  );
}

export function VariantsSection({ draft, errors, update }: ProductSectionProps) {
  const colors = draft.colors;
  const setColor = (index: number, patch: Partial<{ name: string; hex: string }>) =>
    update(
      "colors",
      colors.map((color, i) => (i === index ? { ...color, ...patch } : color)),
    );
  return (
    <Card aria-labelledby="product-variants-heading">
      <CardHeader
        id="product-variants-heading"
        title="Variants"
        description="Sizes and colours shoppers choose from on the product page."
      />
      <CardBody className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13.5px] font-medium">Sizes</legend>
          <SizePicker sizes={draft.sizes} onChange={(sizes) => update("sizes", sizes)} />
          {errors.sizes ? (
            <p role="alert" className="text-[12.5px] text-(--a-danger)">
              {errors.sizes}
            </p>
          ) : null}
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-[13.5px] font-medium">
            Colours <span className="font-normal text-(--a-fg-3)">(optional)</span>
          </legend>
          {colors.map((color, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2">
              <Input
                aria-label={`Colour ${index + 1} name`}
                value={color.name}
                maxLength={40}
                placeholder="e.g. Midnight navy"
                onChange={(event) => setColor(index, { name: event.target.value })}
              />
              <ColorInput
                id={`product-color-${index}`}
                value={color.hex}
                onChange={(hex) => setColor(index, { hex })}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove colour ${index + 1}`}
                onClick={() => update("colors", colors.filter((_, i) => i !== index))}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ))}
          {errors.colors ? (
            <p role="alert" className="text-[12.5px] text-(--a-danger)">
              {errors.colors}
            </p>
          ) : null}
          {colors.length < 30 ? (
            <div>
              <Button variant="ghost" size="sm" onClick={() => update("colors", [...colors, { name: "", hex: "#1f2a44" }])}>
                <Plus aria-hidden="true" />
                Add colour
              </Button>
            </div>
          ) : null}
        </fieldset>
      </CardBody>
    </Card>
  );
}
