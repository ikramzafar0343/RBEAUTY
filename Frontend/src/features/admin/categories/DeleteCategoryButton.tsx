"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import type { CategoryRow } from "@/lib/api/categories";

import { deleteCategoryAction } from "./actions";

export function DeleteCategoryButton({ category }: { category: CategoryRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const blocked = category.productCount > 0;

  const confirm = () => {
    startTransition(async () => {
      const result = await callAction(() => deleteCategoryAction(category.id), CHECK_FIRST);
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success(`“${category.label}” deleted`);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <Button
        variant="dangerGhost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label={`Delete ${category.label}`}
        disabled={blocked}
        title={
          blocked
            ? `Move ${category.productCount} product${category.productCount === 1 ? "" : "s"} off this collection first`
            : undefined
        }
      >
        <Trash2 aria-hidden="true" />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Delete “${category.label}”?`}
        description="This removes the collection from product forms and collection URLs. Products must be moved off it first."
        confirmLabel="Delete collection"
        tone="danger"
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
