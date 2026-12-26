"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { actionFailureMessage } from "@/lib/action-failure";

import { deletePromoAction } from "./actions";

/** Deletes a code after confirmation. A code that was used on an order is refused with the reason. */
export function DeletePromoButton({ promoId, code }: { promoId: string; code: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      try {
        const result = await deletePromoAction(promoId);
        if (result.ok) {
          toast.success(`${code} deleted`);
        } else {
          toast.error(result.error);
        }
        setOpen(false);
      } catch (error) {
        toast.error(actionFailureMessage(error, "The discount was not deleted. Check your connection and try again."));
      }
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
