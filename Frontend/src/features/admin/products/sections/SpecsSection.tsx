"use client";

import { DEFAULT_RETURN_POLICY } from "@/constants/catalog";
import { Button } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Textarea } from "@/features/admin/ui/Field";

import type { ProductSectionProps } from "../model/productDraft";

/** The returns note shown in the product page's Return Policy tab. */
export function SpecsSection({ draft, update }: ProductSectionProps) {
  return (
    <Card aria-labelledby="product-specs-heading">
      <CardHeader
        id="product-specs-heading"
        title="Returns & exchanges"
        description="Shown in the Return Policy tab on the product page."
      />
      <CardBody className="flex flex-col gap-4">
        <Field label="Policy text" htmlFor="product-return-policy">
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
