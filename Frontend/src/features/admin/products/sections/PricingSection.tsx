"use client";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import { currencySymbol, formatMoney } from "@/constants/commerce";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { AffixInput, Field, Select } from "@/features/admin/ui/Field";

import { effectivePrice, type ProductSectionProps } from "../model/productDraft";

export function PricingSection({ draft, errors, update, currency }: ProductSectionProps & { currency: string }) {
  const symbol = currencySymbol(currency);
  const pays = effectivePrice(draft);
  const regular = Number(draft.price);
  const onSale = pays !== null && Number.isFinite(regular) && pays < regular;

  return (
    <Card aria-labelledby="product-pricing-heading">
      <CardHeader id="product-pricing-heading" title="Pricing" />
      <CardBody className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price" htmlFor="product-price" error={errors.price}>
            <AffixInput
              id="product-price"
              prefix={symbol}
              inputMode="decimal"
              value={draft.price}
              onChange={(event) => update("price", event.target.value)}
              placeholder="0"
              aria-invalid={Boolean(errors.price) || undefined}
            />
          </Field>
          <Field
            label="Compare-at price"
            htmlFor="product-compare"
            optional
            hint={draft.discount.trim() ? "Not used while a discount is set." : "Shown struck through when higher than the price."}
            error={errors.compareAtPrice}
          >
            <AffixInput
              id="product-compare"
              prefix={symbol}
              inputMode="decimal"
              value={draft.compareAtPrice}
              disabled={Boolean(draft.discount.trim())}
              onChange={(event) => update("compareAtPrice", event.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount type" htmlFor="product-discount-type">
            <Select
              id="product-discount-type"
              value={draft.discountType}
              onChange={(event) =>
                update(
                  "discountType",
                  event.target.value === DISCOUNT_TYPES.FIXED ? DISCOUNT_TYPES.FIXED : DISCOUNT_TYPES.PERCENTAGE,
                )
              }
            >
              <option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</option>
              <option value={DISCOUNT_TYPES.FIXED}>Fixed amount</option>
            </Select>
          </Field>
          <Field label="Discount" htmlFor="product-discount" optional error={errors.discount}>
            <AffixInput
              id="product-discount"
              {...(draft.discountType === DISCOUNT_TYPES.FIXED ? { prefix: symbol } : { suffix: "%" })}
              inputMode="decimal"
              value={draft.discount}
              onChange={(event) => update("discount", event.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <div className="flex items-center justify-between rounded-[10px] bg-(--a-subtle) px-4 py-3 text-[13.5px]">
          <span className="text-(--a-fg-2)">Customers pay</span>
          <span className="flex items-baseline gap-2 tabular-nums">
            {onSale ? (
              <span className="text-[12.5px] text-(--a-fg-3) line-through">{formatMoney(regular, currency)}</span>
            ) : null}
            <span className="text-[15px] font-semibold">{pays === null ? "—" : formatMoney(pays, currency)}</span>
          </span>
        </div>
      </CardBody>
    </Card>
  );
}
