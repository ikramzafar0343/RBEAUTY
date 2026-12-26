"use client";

import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import type { ActionFailure } from "@/features/admin/model/actionResult";
import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { ContextualSaveBar } from "@/features/admin/ui/ContextualSaveBar";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { PageHeader } from "@/features/admin/ui/Page";
import { ProductStatusBadge } from "@/features/admin/ui/StatusBadge";
import { UnsavedChangesGuard } from "@/features/admin/ui/UnsavedChangesGuard";
import type { SerializedProduct } from "@/types/product";

import { createProductAction, loadProductAction, updateProductAction } from "./actions";
import { DeleteProductButton } from "./DeleteProductButton";
import { mergeDraft } from "./model/mergeDraft";
import {
  type CategoryOption,
  draftFromProduct,
  draftToPayload,
  type ProductDraft,
  type ProductDraftErrors,
  type ProductDraftField,
  type UpdateDraft,
  validateDraft,
} from "./model/productDraft";
import { stockClash, withLatestReturns, withSavedKeys } from "./model/variantDraft";
import { ProductConflictNotice } from "./ProductConflictNotice";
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
  product: loaded,
  currency,
  canDelete,
  categoryOptions = [],
  returnTo = "/admin/inventory",
}: {
  product: SerializedProduct | null;
  currency: string;
  canDelete: boolean;
  categoryOptions?: readonly CategoryOption[] | undefined;
  /** The product list this page was opened from, filters included. */
  returnTo?: string | undefined;
}) {
  const router = useRouter();
  /** The server copy the draft started from: loaded, last saved, or fetched after a conflict. */
  const [product, setProduct] = useState(loaded);
  const baseline = useMemo(() => draftFromProduct(product), [product]);
  const [draft, setDraft] = useState<ProductDraft>(baseline);
  const [errors, setErrors] = useState<ProductDraftErrors>({});
  const [clashes, setClashes] = useState<readonly string[] | null>(null);
  const [uploads, setUploads] = useState(0);
  const [saving, startSaving] = useTransition();
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(baseline), [draft, baseline]);
  const isNew = product === null;
  const uploading = uploads > 0;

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

  const showFailure = (failure: ActionFailure) => {
    const serverErrors = Object.fromEntries(Object.entries(failure.fields ?? {}).filter(([field]) => DRAFT_FIELDS.has(field)));
    setErrors(serverErrors as ProductDraftErrors);
    notifyFailure(failure);
  };

  const save = () => {
    if (uploading) {
      return;
    }
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Fix the highlighted fields to save.");
      focusFirstError(found);
      return;
    }
    const payload = draftToPayload(draft, product);
    startSaving(async () => {
      if (!product) {
        const created = await callAction(() => createProductAction(payload), checkListFirst("the product list"));
        if (!created.ok) {
          showFailure(created);
          return;
        }
        toast.success("Product created");
        router.replace(`/admin/products/${created.data.id}`);
        return;
      }
      const base = { version: product.version, stock: product.stock };
      const result = await callAction(() => updateProductAction(product.id, payload, base, draft.stock !== baseline.stock));
      if (result.ok) {
        // Keep anything typed (or uploaded) while the save was running.
        setDraft((current) => mergeDraft(withSavedKeys(draft, draft), withSavedKeys(current, draft), draftFromProduct(result.data)).draft);
        setProduct(result.data);
        setClashes(null);
        toast.success("Product saved");
        return;
      }
      if (result.kind === "conflict") {
        const latest = await callAction(() => loadProductAction(product.id));
        if (latest.ok) {
          const theirs = draftFromProduct(latest.data);
          const { clashes: changed } = mergeDraft(baseline, draft, theirs);
          const stock = stockClash(draft, product, latest.data);
          setClashes(stock ? [...changed, stock] : changed);
          setDraft((current) => withLatestReturns(mergeDraft(baseline, current, theirs).draft, product, latest.data));
          setProduct(latest.data);
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
      }
      showFailure(result);
    });
  };

  const discard = () => {
    setDraft(baseline);
    setErrors({});
  };

  const sectionProps = { draft, errors, update, categoryOptions };
  const uploadTracker = {
    onUploadStart: (count: number) => setUploads((current) => current + count),
    onUploadEnd: () => setUploads((current) => current - 1),
  };
  const storeHref = product && product.status === "published" ? `/product/${product.id}` : null;

  return (
    <>
      <UnsavedChangesGuard when={(dirty || uploading) && !saving} />
      <ContextualSaveBar
        visible={dirty || saving || uploading}
        message={uploading ? "Uploading photos, then you can save" : isNew ? "Unsaved product" : "Unsaved changes"}
        saving={saving}
        blocked={uploading}
        onSave={save}
        onDiscard={discard}
      />
      <PageHeader
        back={{ href: returnTo, label: "Products" }}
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
      {clashes ? <ProductConflictNotice clashes={clashes} onDismiss={() => setClashes(null)} /> : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]" inert={isNew && saving}>
        <div className="flex min-w-0 flex-col gap-5">
          <DetailsSection {...sectionProps} />
          <MediaSection {...sectionProps} {...uploadTracker} />
          <PricingSection {...sectionProps} currency={currency} />
          <InventorySection {...sectionProps} sku={product?.sku ?? null} product={product} />
          <VariantsSection {...sectionProps} {...uploadTracker} product={product} />
          <VariantStockSection {...sectionProps} product={product} />
          <SpecsSection {...sectionProps} />
        </div>
        <div className="flex flex-col gap-5 lg:sticky lg:top-[calc(var(--a-topbar-h)+20px)]">
          <StatusSection {...sectionProps} />
          <OrganizationSection {...sectionProps} />
        </div>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-(--a-border) pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div>{product && canDelete ? <DeleteProductButton productId={product.id} title={product.title} returnTo={returnTo} /> : null}</div>
        <Button variant="primary" onClick={save} disabled={saving || uploading || (!dirty && !isNew)} aria-busy={saving || undefined}>
          {saving ? "Saving…" : uploading ? "Uploading photos…" : isNew ? "Save product" : "Save"}
        </Button>
      </div>
    </>
  );
}
