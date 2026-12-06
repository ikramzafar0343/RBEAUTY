"use client";

import { Check } from "lucide-react";

import { CATEGORY_LABELS, PRODUCT_CATEGORIES, PRODUCT_STATUS, PRODUCT_STATUS_LABELS } from "@/constants/catalog";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";
import { cn } from "@/lib/cn";

import type { ProductSectionProps } from "../model/productDraft";

const STATUS_HINTS = {
  draft: "Hidden from the store while you finish it.",
  published: "Visible in the store and searchable.",
  archived: "Hidden from the store; kept for your records.",
} as const;

export function StatusSection({ draft, update }: ProductSectionProps) {
  return (
    <Card aria-labelledby="product-status-heading">
      <CardHeader id="product-status-heading" title="Status" />
      <CardBody className="flex flex-col gap-2">
        <Select
          id="product-status"
          aria-labelledby="product-status-heading"
          value={draft.status}
          onChange={(event) =>
            update(
              "status",
              event.target.value === PRODUCT_STATUS.PUBLISHED
                ? PRODUCT_STATUS.PUBLISHED
                : event.target.value === PRODUCT_STATUS.ARCHIVED
                  ? PRODUCT_STATUS.ARCHIVED
                  : PRODUCT_STATUS.DRAFT,
            )
          }
        >
          {Object.values(PRODUCT_STATUS).map((status) => (
            <option key={status} value={status}>
              {PRODUCT_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
        <p className="text-[12.5px] text-(--a-fg-3)">{STATUS_HINTS[draft.status]}</p>
      </CardBody>
    </Card>
  );
}

export function OrganizationSection({ draft, errors, update }: ProductSectionProps) {
  const toggle = (category: (typeof PRODUCT_CATEGORIES)[number]) =>
    update(
      "categories",
      draft.categories.includes(category)
        ? draft.categories.filter((item) => item !== category)
        : [...draft.categories, category],
    );
  return (
    <Card aria-labelledby="product-organization-heading">
      <CardHeader id="product-organization-heading" title="Organization" />
      <CardBody className="flex flex-col gap-5">
        <Field
          label="Collections"
          htmlFor="product-collections"
          hint="The first one you pick is the product's main collection."
          error={errors.categories}
        >
          <ul id="product-collections" className="flex flex-col gap-1" aria-label="Collections">
            {PRODUCT_CATEGORIES.map((category) => {
              const position = draft.categories.indexOf(category);
              const selected = position >= 0;
              return (
                <li key={category}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    onClick={() => toggle(category)}
                    className={cn(
                      "flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13.5px] transition-colors hover:bg-(--a-hover)",
                      selected && "font-medium",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-[18px] place-items-center rounded-[5px] border",
                        selected ? "border-(--a-primary) bg-(--a-primary) text-white" : "border-(--a-border-strong) bg-(--a-surface)",
                      )}
                    >
                      {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                    <span className="flex-1">{CATEGORY_LABELS[category] ?? category}</span>
                    {position === 0 ? <span className="text-[11.5px] font-normal text-(--a-fg-3)">Main</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </Field>
        <Switch
          id="product-best-seller"
          checked={draft.bestSeller}
          onCheckedChange={(checked) => update("bestSeller", checked)}
          label="Feature as a best seller"
          description="Shows a Best seller badge, lists it on the Best sellers page, and fills the homepage Customer favorites row (up to 3 newest)."
        />
      </CardBody>
    </Card>
  );
}
