"use client";

import { Check } from "lucide-react";

import { CATEGORY_LABELS, PRODUCT_STATUS, PRODUCT_STATUS_LABELS } from "@/constants/catalog";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";
import { cn } from "@/lib/cn";

import type { CategoryOption, ProductSectionProps } from "../model/productDraft";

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

function optionLabel(option: CategoryOption): string {
  return option.label || CATEGORY_LABELS[option.slug] || option.slug;
}

export function OrganizationSection({ draft, errors, update, categoryOptions = [] }: ProductSectionProps) {
  const options: readonly CategoryOption[] =
    categoryOptions.length > 0
      ? categoryOptions
      : draft.categories.map((slug) => ({ slug, label: CATEGORY_LABELS[slug] ?? slug }));

  const toggle = (slug: string) =>
    update(
      "categories",
      draft.categories.includes(slug)
        ? draft.categories.filter((item) => item !== slug)
        : [...draft.categories, slug],
    );

  return (
    <Card aria-labelledby="product-organization-heading">
      <CardHeader id="product-organization-heading" title="Organization" />
      <CardBody className="flex flex-col gap-5">
        <Field
          label="Collections"
          htmlFor="product-collections"
          hint="The first one you pick is the product's main collection. Manage the list under Collections."
          error={errors.categories}
        >
          {options.length === 0 ? (
            <p className="text-[13px] text-(--a-fg-3)">
              No collections yet. Create one under Admin → Collections.
            </p>
          ) : (
            <ul id="product-collections" className="flex flex-col gap-1" aria-label="Collections">
              {options.map((option) => {
                const position = draft.categories.indexOf(option.slug);
                const selected = position >= 0;
                return (
                  <li key={option.slug}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={selected}
                      onClick={() => toggle(option.slug)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[9px] border px-3 py-2 text-left text-[13.5px] transition-colors",
                        selected
                          ? "border-(--a-primary)/35 bg-(--a-primary-soft) text-(--a-fg)"
                          : "border-transparent text-(--a-fg-2) hover:bg-(--a-hover)",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded-[4px] border",
                          selected
                            ? "border-(--a-primary) bg-(--a-primary) text-(--a-primary-fg)"
                            : "border-(--a-border-strong) bg-(--a-surface)",
                        )}
                      >
                        {selected ? <Check aria-hidden="true" className="size-3" /> : null}
                      </span>
                      <span className="min-w-0 flex-1 font-medium">{optionLabel(option)}</span>
                      {option.inactive ? <span className="text-[11.5px] font-normal text-(--a-fg-2)">Switched off</span> : null}
                      {position === 0 ? <span className="text-[11.5px] font-normal text-(--a-fg-3)">Main</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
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
