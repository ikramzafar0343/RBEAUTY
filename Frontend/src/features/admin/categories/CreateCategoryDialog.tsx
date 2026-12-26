"use client";

import { Plus } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import type { GlowMode } from "@/constants/card-glow";
import { PRODUCT_CARD_COATS } from "@/constants/storefront";
import { MediaField } from "@/features/admin/storefront/fields/MediaField";
import { ColorField } from "@/features/admin/storefront/fields/TextFields";
import { Button } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { Dialog } from "@/features/admin/ui/Dialog";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
import { GlowOverrideField } from "@/features/admin/ui/GlowOverrideField";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { Switch } from "@/features/admin/ui/Switch";

import { createCategoryAction } from "./actions";

const COLOR_PRESETS = [
  { label: "Silver", color: PRODUCT_CARD_COATS[0] ?? "#E8E8E8" },
  { label: "Taupe", color: PRODUCT_CARD_COATS[1] ?? "#D4D4D4" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#F5F5F5" },
];

export function CreateCategoryDialog() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [cardColor, setCardColor] = useState<string>(PRODUCT_CARD_COATS[0] ?? "#E8E8E8");
  const [showOnHomepage, setShowOnHomepage] = useState(true);
  const [glowMode, setGlowMode] = useState<GlowMode>("default");
  const [glowColor, setGlowColor] = useState("");
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setLabel("");
    setSlug("");
    setDescription("");
    setImageUrl("");
    setCardColor(PRODUCT_CARD_COATS[0] ?? "#E8E8E8");
    setShowOnHomepage(true);
    setGlowMode("default");
    setGlowColor("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => createCategoryAction({
        label,
        ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        cardColor: cardColor.trim(),
        showOnHomepage,
        glowMode,
        glowColor: glowMode === "custom" ? glowColor : "",
      }), checkListFirst("the collection list"));
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success("Collection created");
      reset();
      setOpen(false);
    });
  };

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" />
        Add collection
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title="Add collection"
        description="Collections drive product Organization, homepage tiles, and /collections/[slug] pages."
      >
        <form onSubmit={submit} className="flex max-h-[min(70vh,36rem)] flex-col gap-4 overflow-y-auto pr-1">
          <Field label="Label" htmlFor="category-label">
            <Input
              id="category-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="e.g. Hot Tools"
              autoFocus
              required
            />
          </Field>
          <Field label="Slug (optional)" htmlFor="category-slug" hint="Leave blank to generate from the label.">
            <Input
              id="category-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="hot-tools"
            />
          </Field>
          <Field label="Description" htmlFor="category-description" optional>
            <Textarea
              id="category-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={240}
              placeholder="Short line under the tile title."
            />
          </Field>
          <MediaField
            label="Tile image"
            hint="Shown on the homepage Shop-by-Category grid."
            value={imageUrl}
            fit="contain"
            defaultCutout
            frameColor={cardColor}
            onChange={(src) => setImageUrl(src)}
          />
          <ColorField label="Card colour" value={cardColor} presets={COLOR_PRESETS} onChange={setCardColor} />
          <GlowOverrideField
            id={"create-category-glow"}
            mode={glowMode}
            color={glowColor}
            hint="Overrides the store glow on this collection's homepage tile."
            onChange={(mode, color) => {
              setGlowMode(mode);
              setGlowColor(color);
            }}
          />
          <Switch
            id="category-show-home"
            checked={showOnHomepage}
            onCheckedChange={setShowOnHomepage}
            label="Show on homepage"
            description="Inactive collections never appear on the homepage."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending || !label.trim()}>
              {pending ? "Saving…" : "Create"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
