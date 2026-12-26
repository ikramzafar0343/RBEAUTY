"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { deletePromoAction } from "./actions";

/** Deletes a code after confirmation. A code that was used on an order is refused with the reason. */
export function DeletePromoButton({ promoId, code }: { promoId: string; code: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const result = await callAction(() => deletePromoAction(promoId), CHECK_FIRST);
      if (result.ok) {
        toast.success(`${code} deleted`);
      } else {
        notifyFailure(result);
      }
      setOpen(false);
    });

  return (
    <>
      <Button variant="dangerGhost" size="icon" onClick={() => setOpen(true)} aria-label={`Delete ${code}`}>
        <Trash2 aria-hidden="true" />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Delete ${code}?`}
        description="This can't be undone. A code that was used on an order can't be deleted; turn it off instead."
        confirmLabel="Delete"
        tone="danger"
        pending={pending}
        onConfirm={remove}
      />
    </>
  );
}
