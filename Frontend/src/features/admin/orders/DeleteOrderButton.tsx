"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { deleteOrderAction } from "./actions";

export function DeleteOrderButton({
  orderId,
  orderNumber,
  compact = false,
  returnTo,
  blockedReason = null,
}: {
  orderId: string;
  orderNumber: string;
  compact?: boolean;
  /** Where to go afterwards; without it the current (list) page stays open and refreshes. */
  returnTo?: string | undefined;
  /** Why this order can't be deleted now; disables the button and is shown under it. */
  blockedReason?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    startTransition(async () => {
      const result = await callAction(() => deleteOrderAction(orderId), CHECK_FIRST);
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success(`Order #${orderNumber} deleted`);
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
        size={compact ? "icon" : "sm"}
        onClick={() => setOpen(true)}
        disabled={blockedReason !== null}
        aria-describedby={blockedReason ? "order-delete-blocked" : undefined}
        aria-label={compact ? `Delete order #${orderNumber}` : undefined}
      >
        <Trash2 aria-hidden="true" />
        {compact ? null : "Delete order"}
      </Button>
      {blockedReason ? (
        <p id="order-delete-blocked" className="max-w-[20rem] text-right text-[12.5px] text-(--a-fg-2)">
          {blockedReason}
        </p>
      ) : null}
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Delete order #${orderNumber}?`}
        description="The order is removed from your order list and any stock it reserved is released. To stop fulfilment but keep the record, cancel the order instead."
        confirmLabel="Delete order"
        tone="danger"
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
