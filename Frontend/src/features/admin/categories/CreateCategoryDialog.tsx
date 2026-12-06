"use client";

import { Plus } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { Dialog } from "@/features/admin/ui/Dialog";
import { Field, Input } from "@/features/admin/ui/Field";

import { createCategoryAction } from "./actions";

export function CreateCategoryDialog() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await createCategoryAction({
        label,
        ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Collection created");
      setLabel("");
      setSlug("");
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
        description="New collections show up on product Organization checkboxes and can power /collections/[slug]."
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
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
