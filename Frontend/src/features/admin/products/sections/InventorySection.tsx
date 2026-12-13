"use client";

import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Input } from "@/features/admin/ui/Field";

import type { ProductSectionProps } from "../model/productDraft";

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
