"use client";

import { Pencil } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { Dialog } from "@/features/admin/ui/Dialog";
import { Field, Input } from "@/features/admin/ui/Field";
import type { CategoryRow } from "@/lib/api/categories";

import { updateCategoryAction } from "./actions";

export function EditCategoryButton({ category }: { category: CategoryRow }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(category.label);
  const [slug, setSlug] = useState(category.slug);
  const [pending, startTransition] = useTransition();

  const openDialog = () => {
    setLabel(category.label);
    setSlug(category.slug);
    setOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateCategoryAction(category.id, {
        label: label.trim(),
        slug: slug.trim().toLowerCase(),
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
        <form onSubmit={submit} className="flex flex-col gap-4">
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
