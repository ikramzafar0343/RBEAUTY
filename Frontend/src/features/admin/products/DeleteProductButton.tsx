"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { deleteProductAction } from "./actions";

export function DeleteProductButton({
  productId,
  title,
  compact = false,
  returnTo,
}: {
  productId: string;
  title: string;
  compact?: boolean;
  /** Where to go afterwards; without it the current (list) page stays open and refreshes. */
  returnTo?: string | undefined;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    startTransition(async () => {
      const result = await callAction(() => deleteProductAction(productId), CHECK_FIRST);
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success(`“${title}” deleted`);
      setOpen(false);
      if (returnTo) {
        router.replace(returnTo);
      }
      router.refresh();
    });
  };

  return (
    <>
      <Button
        variant="dangerGhost"
        size={compact ? "icon" : undefined}
        onClick={() => setOpen(true)}
        aria-label={compact ? `Delete ${title}` : undefined}
      >
        <Trash2 aria-hidden="true" />
        {compact ? null : "Delete product"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Delete “${title}”?`}
        description="It disappears from the store and from this list. Past orders keep their line items. To hide it temporarily, set the status to Draft or Archived instead."
        confirmLabel="Delete product"
        tone="danger"
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
