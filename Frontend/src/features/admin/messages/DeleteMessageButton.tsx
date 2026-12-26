"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { deleteContactAction } from "./actions";

export function DeleteMessageButton({
  id,
  name,
  compact = false,
}: {
  id: string;
  name: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () => {
    startTransition(async () => {
      const result = await callAction(() => deleteContactAction(id), CHECK_FIRST);
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success("Message deleted");
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <Button
        variant="dangerGhost"
        size={compact ? "icon" : "sm"}
        onClick={() => setOpen(true)}
        aria-label={compact ? `Delete message from ${name}` : undefined}
      >
        <Trash2 aria-hidden="true" />
        {compact ? null : "Delete"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={`Delete message from ${name}?`}
        description="This removes the contact form submission from your inbox. This cannot be undone."
        confirmLabel="Delete message"
        tone="danger"
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
