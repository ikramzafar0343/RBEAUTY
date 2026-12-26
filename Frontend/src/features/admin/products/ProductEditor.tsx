"use client";

import { ExternalLink, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { ContextualSaveBar } from "@/features/admin/ui/ContextualSaveBar";
import { PageHeader } from "@/features/admin/ui/Page";
import { ProductStatusBadge } from "@/features/admin/ui/StatusBadge";
import { UnsavedChangesGuard } from "@/features/admin/ui/UnsavedChangesGuard";
import type { SerializedProduct } from "@/types/product";

import { createProductAction, updateProductAction } from "./actions";
import { DeleteProductButton } from "./DeleteProductButton";
import {
  draftFromProduct,
  draftToPayload,
  type ProductDraft,
  type ProductDraftErrors,
  type ProductDraftField,
  type UpdateDraft,
  validateDraft,
} from "./model/productDraft";
import { DetailsSection } from "./sections/DetailsSection";
import { InventorySection } from "./sections/InventorySection";
import { MediaSection } from "./sections/MediaSection";
import { OrganizationSection, StatusSection } from "./sections/OrganizationSection";
import { PricingSection } from "./sections/PricingSection";
import { SpecsSection } from "./sections/SpecsSection";
import { VariantsSection } from "./sections/VariantsSection";
import { VariantStockSection } from "./sections/VariantStockSection";

/** Where to scroll when a field fails validation. */
const FIELD_ANCHORS: Partial<Record<ProductDraftField, string>> = {
  title: "product-title",
  price: "product-price",
  compareAtPrice: "product-compare",
  discount: "product-discount",
  stock: "product-stock",
  categories: "product-organization-heading",
  sizes: "product-variants-heading",
  colors: "product-variants-heading",
  variantStock: "product-variant-stock-heading",
  images: "product-media-heading",
  tileColor: "product-tile-color",
  glowColor: "product-glow-mode",
};

const DRAFT_FIELDS = new Set<string>(Object.keys(draftFromProduct(null)));

function focusFirstError(errors: ProductDraftErrors) {
  const field = (Object.keys(errors) as ProductDraftField[]).find((key) => FIELD_ANCHORS[key]);
  const element = field ? document.getElementById(FIELD_ANCHORS[field] ?? "") : null;
  element?.scrollIntoView({ behavior: "smooth", block: "center" });
  if (element instanceof HTMLInputElement) {
    element.focus({ preventScroll: true });
  }
}

export function ProductEditor({
  product,
  currency,
  canDelete,
  categoryOptions = [],
}: {
  product: SerializedProduct | null;
  currency: string;
  canDelete: boolean;
  categoryOptions?: readonly { slug: string; label: string }[] | undefined;
}) {
  const router = useRouter();
  const initial = useMemo(() => draftFromProduct(product), [product]);
  const [baseline, setBaseline] = useState(initial);
  const [draft, setDraft] = useState<ProductDraft>(initial);
  const [errors, setErrors] = useState<ProductDraftErrors>({});
  const [conflict, setConflict] = useState(false);
  const [saving, startSaving] = useTransition();
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(baseline), [draft, baseline]);
  const isNew = product === null;

  const update = useCallback<UpdateDraft>((field, value) => {
    setDraft((current) => ({
      ...current,
      [field]: typeof value === "function" ? value(current[field]) : value,
    }));
    setErrors((current) => {
      if (!current[field]) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  const save = () => {
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Fix the highlighted fields to save.");
      focusFirstError(found);
      return;
    }
    const payload = draftToPayload(draft, product);
    startSaving(async () => {
      const result = product
        ? await updateProductAction(product.id, payload, product.version)
        : await createProductAction(payload);
      if (result.ok) {
        // The saved copy arrives with the action's response; typed stock numbers are part of it now.
        const saved = {
          ...draft,
          colors: draft.colors.map((color) => ({ ...color, key: color.name.trim() })),
          variantStock: { ...draft.variantStock, edits: {}, returnsHandled: false },
        };
        setBaseline(saved);
        setDraft(saved);
        toast.success(isNew ? "Product created" : "Product saved");
        if ("id" in result.data) {
          router.replace(`/admin/products/${result.data.id}`);
        }
        return;
      }
      if (result.kind === "conflict" && product) {
        setConflict(true);
      }
      const serverErrors = Object.fromEntries(
        Object.entries(result.fields ?? {}).filter(([field]) => DRAFT_FIELDS.has(field)),
      ) as ProductDraftErrors;
      setErrors(serverErrors);
      toast.error(result.error);
    });
  };

  const discard = () => {
    setDraft(baseline);
    setErrors({});
  };

  const sectionProps = { draft, errors, update, categoryOptions };
  const storeHref = product && product.status === "published" ? `/product/${product.id}` : null;

  return (
    <>
      <UnsavedChangesGuard when={dirty && !saving} />
      <ContextualSaveBar
        visible={dirty || saving}
        message={isNew ? "Unsaved product" : "Unsaved changes"}
        saving={saving}
        onSave={save}
        onDiscard={discard}
      />
      <PageHeader
        back={{ href: "/admin/inventory", label: "Products" }}
        title={isNew ? "Add product" : product.title}
        meta={product ? <ProductStatusBadge status={product.status} /> : null}
        description={product ? `SKU ${product.sku}` : "Fill in the details, add photos, then save."}
        actions={
          storeHref ? (
            <ButtonLink href={storeHref} external variant="secondary">
              <ExternalLink aria-hidden="true" />
              View in store
            </ButtonLink>
          ) : null
        }
      />
      {conflict ? (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-[12px] border border-(--a-warning) bg-(--a-warning-soft) px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[13.5px]">
            <strong className="font-semibold">Someone else changed this product.</strong> Reload to get the latest
            version — your unsaved edits on this page will be replaced.
          </p>
          <Button variant="secondary" size="sm" onClick={() => router.refresh()}>
            <RotateCw aria-hidden="true" />
            Reload product
          </Button>
        </div>
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <DetailsSection {...sectionProps} />
          <MediaSection {...sectionProps} />
          <PricingSection {...sectionProps} currency={currency} />
          <InventorySection {...sectionProps} sku={product?.sku ?? null} product={product} />
          <VariantsSection {...sectionProps} product={product} />
          <VariantStockSection {...sectionProps} product={product} />
          <SpecsSection {...sectionProps} />
        </div>
        <div className="flex flex-col gap-5 lg:sticky lg:top-[calc(var(--a-topbar-h)+20px)]">
          <StatusSection {...sectionProps} />
          <OrganizationSection {...sectionProps} />
        </div>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-(--a-border) pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div>{product && canDelete ? <DeleteProductButton productId={product.id} title={product.title} /> : null}</div>
        <Button variant="primary" onClick={save} disabled={saving || (!dirty && !isNew)} aria-busy={saving || undefined}>
          {saving ? "Saving…" : isNew ? "Save product" : "Save"}
        </Button>
      </div>
    </>
  );
}
