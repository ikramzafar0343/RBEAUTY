"use client";

import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";

import { CmsImage } from "@/components/media/cms-image";
import { Button } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ColorInput } from "@/features/admin/ui/ColorInput";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { Input } from "@/features/admin/ui/Field";
import { notifyUploadFailure } from "@/features/admin/ui/notifyFailure";
import { uploadAdminMedia } from "@/lib/upload-client";
import type { SerializedProduct } from "@/types/product";

import { type ColorDraft, isReservedSize, type ProductSectionProps, type UploadTracker } from "../model/productDraft";
import { totalUnits, withOptions } from "../model/variantDraft";

const MAX_SIZES = 30;
const MAX_COLORS = 30;

/** Sizes are typed by the admin: each one becomes a removable chip, in the order added. */
function SizeEditor({ sizes, onChange }: { sizes: string[]; onChange: (sizes: string[]) => void }) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const add = () => {
    const size = value.trim();
    if (!size) {
      return;
    }
    if (isReservedSize(size)) {
      setProblem("“Custom” isn't a size. Enter the real sizes you sell.");
      return;
    }
    if (sizes.some((item) => item.toLowerCase() === size.toLowerCase())) {
      setProblem(`“${size}” is already added.`);
      return;
    }
    onChange([...sizes, size]);
    setValue("");
    setProblem(null);
  };
  return (
    <div className="flex flex-col gap-2.5">
      {sizes.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Sizes on sale">
          {sizes.map((size) => (
            <li
              key={size}
              className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-(--a-border-strong) bg-(--a-surface) pr-1 pl-3 text-[13px] font-medium"
            >
              {size}
              <button
                type="button"
                aria-label={`Remove size ${size}`}
                onClick={() => onChange(sizes.filter((item) => item !== size))}
                className="grid size-6 place-items-center rounded-[6px] text-(--a-fg-3) hover:bg-(--a-hover) hover:text-(--a-fg)"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12.5px] text-(--a-fg-3)">No sizes: shoppers buy it as one size. Add sizes only if this product comes in several.</p>
      )}
      {sizes.length < MAX_SIZES ? (
        <div className="flex max-w-xs gap-2">
          <Input
            aria-label="Add a size"
            value={value}
            maxLength={40}
            placeholder="e.g. 7 inch, 100 ml, M"
            onChange={(event) => {
              setValue(event.target.value);
              setProblem(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
          />
          <Button variant="secondary" onClick={add} disabled={!value.trim()}>
            Add
          </Button>
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="text-[12.5px] text-(--a-danger)">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** Photo for one colour: shown on the product page when the shopper picks that colour. */
function ColorPhoto({
  color,
  index,
  onChange,
  onUploadStart,
  onUploadEnd,
}: { color: ColorDraft; index: number; onChange: (imageUrl: string | null) => void } & UploadTracker) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const label = color.name.trim() || `colour ${index + 1}`;
  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setUploading(true);
    onUploadStart(1);
    const result = await uploadAdminMedia(file, { raw: true });
    if ("error" in result) {
      notifyUploadFailure(result, file.name);
    } else {
      onChange(result.url);
    }
    setUploading(false);
    onUploadEnd();
  };
  return (
    <div className="flex items-center gap-2">
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      {color.imageUrl ? (
        <span className="relative size-10 shrink-0 overflow-hidden rounded-[8px] border border-(--a-border)">
          <CmsImage src={color.imageUrl} alt={`Photo for ${label}`} fill sizes="40px" className="object-cover" />
        </span>
      ) : null}
      <Button variant="secondary" size="sm" disabled={uploading} onClick={() => input.current?.click()}>
        {uploading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <ImagePlus aria-hidden="true" />}
        {uploading ? "Uploading…" : color.imageUrl ? "Change photo" : "Add photo"}
      </Button>
      {color.imageUrl && !uploading ? (
        <Button variant="ghost" size="sm" onClick={() => onChange(null)} aria-label={`Remove photo for ${label}`}>
          Remove
        </Button>
      ) : null}
    </div>
  );
}

export function VariantsSection({
  draft,
  errors,
  update,
  product,
  onUploadStart,
  onUploadEnd,
}: ProductSectionProps & UploadTracker & { product: SerializedProduct | null }) {
  const colors = draft.colors;
  const [removal, setRemoval] = useState<{ units: number; apply: () => void } | null>(null);
  /** Adds or removes sizes/colours; asks first when that drops counted stock. */
  const changeOptions = (next: { sizes: string[] } | { colors: ColorDraft[] }) => {
    const changed = withOptions(draft, product, next);
    const units = totalUnits(draft, product) - totalUnits(changed, product);
    const apply = () => {
      update("sizes", changed.sizes);
      // Photos that finished uploading meanwhile stay on their colour.
      update("colors", (current) => changed.colors.map((color) => current.find((item) => item.key === color.key) ?? color));
      update("stock", changed.stock);
      update("variantStock", changed.variantStock);
      setRemoval(null);
    };
    if (units > 0) {
      setRemoval({ units, apply });
    } else {
      apply();
    }
  };
  // Functional update: a photo upload finishing later must not undo edits made meanwhile.
  const setColor = (index: number, patch: Partial<ColorDraft>) =>
    update("colors", (current) => current.map((color, i) => (i === index ? { ...color, ...patch } : color)));
  return (
    <Card aria-labelledby="product-variants-heading">
      <CardHeader
        id="product-variants-heading"
        title="Variants"
        description="Sizes and colours shoppers choose from on the product page."
      />
      <CardBody className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13.5px] font-medium">
            Sizes <span className="font-normal text-(--a-fg-3)">(optional)</span>
          </legend>
          <SizeEditor sizes={draft.sizes} onChange={(sizes) => changeOptions({ sizes })} />
          {errors.sizes ? (
            <p role="alert" className="text-[12.5px] text-(--a-danger)">
              {errors.sizes}
            </p>
          ) : null}
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-[13.5px] font-medium">
            Colours <span className="font-normal text-(--a-fg-3)">(optional)</span>
          </legend>
          <p className="-mt-1 text-[12.5px] text-(--a-fg-3)">Add a photo to each colour: shoppers see it when they pick that colour.</p>
          {colors.map((color, index) => (
            <div key={color.key} className="flex flex-col gap-2 rounded-[10px] border border-(--a-border) p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2">
                <Input
                  aria-label={`Colour ${index + 1} name`}
                  value={color.name}
                  maxLength={40}
                  placeholder="e.g. Matte black"
                  onChange={(event) => setColor(index, { name: event.target.value })}
                />
                <ColorInput id={`product-color-${index}`} value={color.hex} onChange={(hex) => setColor(index, { hex })} />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove colour ${index + 1}`}
                  onClick={() => changeOptions({ colors: colors.filter((_, i) => i !== index) })}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
              <ColorPhoto color={color} index={index} onChange={(imageUrl) => setColor(index, { imageUrl })} onUploadStart={onUploadStart} onUploadEnd={onUploadEnd} />
            </div>
          ))}
          {errors.colors ? (
            <p role="alert" className="text-[12.5px] text-(--a-danger)">
              {errors.colors}
            </p>
          ) : null}
          {colors.length < MAX_COLORS ? (
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => changeOptions({ colors: [...colors, { key: `new:${Date.now()}`, name: "", hex: "#1f2a44", imageUrl: null }] })}
              >
                <Plus aria-hidden="true" />
                Add colour
              </Button>
            </div>
          ) : null}
        </fieldset>
        <ConfirmDialog
          open={removal !== null}
          onOpenChange={(open) => {
            if (!open) {
              setRemoval(null);
            }
          }}
          title="Remove this option and its stock?"
          description={`${removal?.units ?? 0} in stock will be taken off the total when you save.`}
          confirmLabel="Remove"
          tone="danger"
          onConfirm={() => removal?.apply()}
        />
      </CardBody>
    </Card>
  );
}
