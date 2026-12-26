"use client";

import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ChangeEvent, useId, useState } from "react";

import { CmsImage } from "@/components/media/cms-image";
import { PRODUCT_CARD_COATS } from "@/constants/storefront";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ColorInput } from "@/features/admin/ui/ColorInput";
import { Field } from "@/features/admin/ui/Field";
import { GlowOverrideField } from "@/features/admin/ui/GlowOverrideField";
import { notifyUploadFailure } from "@/features/admin/ui/notifyFailure";
import { Switch } from "@/features/admin/ui/Switch";
import { uploadAdminMedia } from "@/lib/upload-client";

import type { ProductSectionProps, UploadTracker } from "../model/productDraft";

const MAX_IMAGES = 30;
const BACKDROP_PRESETS = [
  { label: "Silver", color: PRODUCT_CARD_COATS[0] ?? "#d0d5d2" },
  { label: "Taupe", color: PRODUCT_CARD_COATS[1] ?? "#8e8a86" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#c5c9cc" },
];

const iconButton =
  "grid size-7 place-items-center rounded-[7px] bg-white/95 text-(--a-fg-2) shadow-sm hover:text-(--a-fg) disabled:opacity-40 [&_svg]:size-3.5";

export function MediaSection({ draft, errors, update, onUploadStart, onUploadEnd }: ProductSectionProps & UploadTracker) {
  const inputId = useId();
  const [uploading, setUploading] = useState(0);
  const [cutout, setCutout] = useState(true);
  const images = draft.images;

  const move = (from: number, to: number) => {
    const next = [...images];
    const [item] = next.splice(from, 1);
    if (item) {
      next.splice(to, 0, item);
      update("images", next);
    }
  };

  const onFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, MAX_IMAGES - images.length - uploading);
    event.target.value = "";
    if (files.length === 0) {
      return;
    }
    setUploading((count) => count + files.length);
    onUploadStart(files.length);
    for (const file of files) {
      const result = await uploadAdminMedia(file, { raw: !cutout });
      if ("error" in result) {
        notifyUploadFailure(result, file.name);
      } else {
        const { url } = result;
        update("images", (current) => [...current, { url, alt: "" }]);
      }
      setUploading((count) => count - 1);
      onUploadEnd();
    }
  };

  return (
    <Card aria-labelledby="product-media-heading">
      <CardHeader
        id="product-media-heading"
        title="Media"
        description="The first photo is the cover on product cards. Use the arrows to reorder."
      />
      <CardBody className="flex flex-col gap-5">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Product photos">
          <AnimatePresence initial={false}>
            {images.map((image, index) => (
              <motion.li
                key={image.url}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="flex flex-col gap-1.5"
              >
                <div
                  className="group relative aspect-[4/5] overflow-hidden rounded-[12px] border border-(--a-border)"
                  style={{ background: draft.tileColor || "var(--a-muted-bg)" }}
                >
                  <CmsImage src={image.url} alt={image.alt} fill sizes="200px" className="object-contain" />
                  {index === 0 ? (
                    <span className="absolute top-2 left-2 rounded-full bg-(--a-fg) px-2 py-0.5 text-[11px] font-semibold text-white">
                      Cover
                    </span>
                  ) : null}
                  <div className="absolute right-2 bottom-2 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      className={iconButton}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                      aria-label={`Move photo ${index + 1} earlier`}
                    >
                      <ArrowLeft />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      disabled={index === images.length - 1}
                      onClick={() => move(index, index + 1)}
                      aria-label={`Move photo ${index + 1} later`}
                    >
                      <ArrowRight />
                    </button>
                    <button
                      type="button"
                      className={`${iconButton} hover:text-(--a-danger)`}
                      onClick={() => update("images", images.filter((_, i) => i !== index))}
                      aria-label={`Remove photo ${index + 1}`}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
                <input
                  value={image.alt}
                  onChange={(event) =>
                    update(
                      "images",
                      images.map((item, i) => (i === index ? { ...item, alt: event.target.value } : item)),
                    )
                  }
                  placeholder="Alt text"
                  aria-label={`Alt text for photo ${index + 1}`}
                  maxLength={300}
                  className="h-8 w-full rounded-[8px] border border-(--a-border) bg-(--a-surface) px-2.5 text-[12.5px] placeholder:text-(--a-fg-3) focus:border-(--a-primary) focus:outline-none"
                />
              </motion.li>
            ))}
          </AnimatePresence>
          {Array.from({ length: uploading }, (_, index) => (
            <li
              key={`uploading-${index}`}
              className="grid aspect-[4/5] place-items-center rounded-[12px] border border-dashed border-(--a-border-strong) bg-(--a-subtle)"
            >
              <LoaderCircle aria-label="Uploading" className="size-5 animate-spin text-(--a-fg-3)" />
            </li>
          ))}
          {images.length + uploading < MAX_IMAGES ? (
            <li>
              <label
                htmlFor={inputId}
                className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-(--a-border-strong) bg-(--a-subtle) px-3 text-center text-[13px] text-(--a-fg-2) transition-colors hover:border-(--a-primary) hover:bg-(--a-primary-soft) hover:text-(--a-primary) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--a-primary)"
              >
                <ImagePlus aria-hidden="true" className="size-5" />
                <span className="font-medium">Add photos</span>
                <span className="text-[11.5px] text-(--a-fg-3)">PNG, JPG, WEBP · 5 MB</span>
              </label>
              <input
                id={inputId}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                multiple
                className="sr-only"
                onChange={(event) => void onFiles(event)}
              />
            </li>
          ) : null}
        </ul>
        {errors.images ? (
          <p role="alert" className="text-[12.5px] text-(--a-danger)">
            {errors.images}
          </p>
        ) : null}
        <Switch
          id="product-cutout"
          checked={cutout}
          onCheckedChange={setCutout}
          label="Remove studio background on upload"
          description="Cuts the product out so it sits on the card backdrop colour. Turn off for lifestyle photos."
        />
        <Field
          label="Card backdrop"
          htmlFor="product-tile-color"
          optional
          hint="Colour behind the product on collection cards."
          error={errors.tileColor}
        >
          <ColorInput
            id="product-tile-color"
            value={draft.tileColor}
            onChange={(value) => update("tileColor", value)}
            presets={BACKDROP_PRESETS}
            allowEmpty
            invalid={Boolean(errors.tileColor)}
          />
        </Field>
        <GlowOverrideField
          id="product-glow-mode"
          mode={draft.glowMode}
          color={draft.glowColor}
          hint="Overrides the collection and store glow on this product's cards."
          error={errors.glowColor}
          onChange={(mode, color) => {
            update("glowMode", mode);
            update("glowColor", color);
          }}
        />
      </CardBody>
    </Card>
  );
}
