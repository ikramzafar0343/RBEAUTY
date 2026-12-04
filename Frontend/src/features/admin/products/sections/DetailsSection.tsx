"use client";

import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
import { ListInput } from "@/features/admin/ui/ListInput";

import type { ProductSectionProps } from "../model/productDraft";

export function DetailsSection({ draft, errors, update }: ProductSectionProps) {
  return (
    <Card aria-labelledby="product-details-heading">
      <CardHeader id="product-details-heading" title="Details" />
      <CardBody className="flex flex-col gap-4">
        <Field label="Title" htmlFor="product-title" error={errors.title}>
          <Input
            id="product-title"
            value={draft.title}
            onChange={(event) => update("title", event.target.value)}
            placeholder="e.g. Navy Windowpane Blazer"
            maxLength={200}
            aria-invalid={Boolean(errors.title) || undefined}
          />
        </Field>
        <Field
          label="Short description"
          htmlFor="product-intro"
          optional
          hint="One or two sentences for product cards and search results. Left empty, the first line of the description is used."
        >
          <Textarea
            id="product-intro"
            value={draft.intro}
            onChange={(event) => update("intro", event.target.value)}
            maxLength={5_000}
            className="min-h-16"
          />
        </Field>
        <Field label="Description" htmlFor="product-detail" optional>
          <Textarea
            id="product-detail"
            value={draft.detail}
            onChange={(event) => update("detail", event.target.value)}
            maxLength={20_000}
            className="min-h-36"
            placeholder="Fabric, cut, occasion — what makes this piece worth buying."
          />
        </Field>
        <Field label="Highlights" htmlFor="product-highlights" optional hint="Short bullet points shown near the price.">
          <ListInput
            id="product-highlights"
            values={draft.highlights}
            onChange={(values) => update("highlights", values)}
            addLabel="Add highlight"
            placeholder="e.g. Half-canvas construction"
          />
        </Field>
      </CardBody>
    </Card>
  );
}
