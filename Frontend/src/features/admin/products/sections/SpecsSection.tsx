"use client";

import { DEFAULT_RETURN_POLICY, PRODUCT_SPECIFICATION_FIELDS } from "@/constants/catalog";
import { Button } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Textarea } from "@/features/admin/ui/Field";

import type { ProductSectionProps } from "../model/productDraft";

const SPEC_HINTS: Record<(typeof PRODUCT_SPECIFICATION_FIELDS)[number]["key"], string> = {
  composition: "e.g. 70% wool, 30% cashmere; fully lined.",
  care: "e.g. Dry clean only. Steam to refresh.",
  includes: "e.g. Slim fit. Model is 6′0″ wearing size M.",
};

/** Product-page tabs (fabric, care, size & fit) and the returns note. */
export function SpecsSection({ draft, update }: ProductSectionProps) {
  return (
    <Card aria-labelledby="product-specs-heading">
      <CardHeader
        id="product-specs-heading"
        title="Product page details"
        description="Shown in the expandable sections under the buy button."
      />
      <CardBody className="flex flex-col gap-4">
        {PRODUCT_SPECIFICATION_FIELDS.map((spec) => (
          <Field key={spec.key} label={spec.label} htmlFor={`product-spec-${spec.key}`} optional>
            <Textarea
              id={`product-spec-${spec.key}`}
              value={draft[spec.key]}
              onChange={(event) => update(spec.key, event.target.value)}
              placeholder={SPEC_HINTS[spec.key]}
              maxLength={2_000}
              className="min-h-20"
            />
          </Field>
        ))}
        <Field label="Returns & exchanges" htmlFor="product-return-policy">
          <Textarea
            id="product-return-policy"
            value={draft.returnPolicy}
            onChange={(event) => update("returnPolicy", event.target.value)}
            maxLength={5_000}
            className="min-h-24"
          />
        </Field>
        {draft.returnPolicy.trim() !== DEFAULT_RETURN_POLICY.trim() ? (
          <div>
            <Button variant="link" size="sm" onClick={() => update("returnPolicy", DEFAULT_RETURN_POLICY)}>
              Reset to the store&apos;s standard policy
            </Button>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
