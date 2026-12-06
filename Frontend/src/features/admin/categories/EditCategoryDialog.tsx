"use client";

import { Pencil } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { PRODUCT_CARD_COATS } from "@/constants/storefront";
import { MediaField } from "@/features/admin/storefront/fields/MediaField";
import { ColorField } from "@/features/admin/storefront/fields/TextFields";
import { Button } from "@/features/admin/ui/Button";
import { Dialog } from "@/features/admin/ui/Dialog";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";
import type { CategoryRow } from "@/lib/api/categories";

import { updateCategoryAction } from "./actions";

const COLOR_PRESETS = [
  { label: "Silver", color: PRODUCT_CARD_COATS[0] ?? "#E8E8E8" },
  { label: "Taupe", color: PRODUCT_CARD_COATS[1] ?? "#D4D4D4" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#F5F5F5" },
];

export function EditCategoryButton({ category }: { category: CategoryRow }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(category.label);
  const [slug, setSlug] = useState(category.slug);
  const [description, setDescription] = useState(category.description);
  const [imageUrl, setImageUrl] = useState(category.imageUrl);
  const [cardColor, setCardColor] = useState<string>(category.cardColor || (PRODUCT_CARD_COATS[0] ?? "#E8E8E8"));
  const [showOnHomepage, setShowOnHomepage] = useState(category.showOnHomepage);
  const [isActive, setIsActive] = useState(category.isActive);
  const [pending, startTransition] = useTransition();

  const openDialog = () => {
    setLabel(category.label);
    setSlug(category.slug);
    setDescription(category.description ?? "");
    setImageUrl(category.imageUrl ?? "");
    setCardColor(category.cardColor || (PRODUCT_CARD_COATS[0] ?? "#E8E8E8"));
    setShowOnHomepage(category.showOnHomepage);
    setIsActive(category.isActive);
    setOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateCategoryAction(category.id, {
        label: label.trim(),
        slug: slug.trim().toLowerCase(),
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        cardColor: cardColor.trim(),
        showOnHomepage,
        isActive,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Collection updated");
      setOpen(false);
    });
  };

  return (
    <>
      <Button variant="ghost" size="icon" onClick={openDialog} aria-label={`Edit ${category.label}`}>
        <Pencil aria-hidden="true" />
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Edit “${category.label}”`}
        description="Changing the slug updates products that already use this collection."
      >
        <form onSubmit={submit} className="flex max-h-[min(70vh,36rem)] flex-col gap-4 overflow-y-auto pr-1">
          <Field label="Label" htmlFor={`edit-label-${category.id}`}>
            <Input
              id={`edit-label-${category.id}`}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              required
            />
          </Field>
          <Field label="Slug" htmlFor={`edit-slug-${category.id}`}>
            <Input
              id={`edit-slug-${category.id}`}
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              required
            />
          </Field>
          <Field label="Description" htmlFor={`edit-description-${category.id}`} optional>
            <Textarea
              id={`edit-description-${category.id}`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={240}
            />
          </Field>
          <MediaField
            label="Tile image"
            hint="Shown on the homepage Shop-by-Category grid."
            value={imageUrl}
            fit="contain"
            defaultCutout
            onChange={(src) => setImageUrl(src)}
          />
          <ColorField label="Card colour" value={cardColor} presets={COLOR_PRESETS} onChange={setCardColor} />
          <Switch
            id={`edit-show-home-${category.id}`}
            checked={showOnHomepage}
            onCheckedChange={setShowOnHomepage}
            label="Show on homepage"
          />
          <Switch
            id={`edit-active-${category.id}`}
            checked={isActive}
            onCheckedChange={setIsActive}
            label="Active"
            description="Inactive collections are hidden from Organization and the storefront."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending || !label.trim() || !slug.trim()}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
