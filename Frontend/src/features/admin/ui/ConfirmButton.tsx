"use client";

import type { ReactNode } from "react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import type { ActionResult } from "@/features/admin/model/actionResult";

import { Button } from "./Button";
import { callAction, CHECK_FIRST } from "./callAction";
import { ConfirmDialog } from "./Dialog";
import { notifyFailure } from "./notifyFailure";

/** Destructive button: asks first, runs the action, then reports the result. */
export function ConfirmButton({
  action,
  title,
  description,
  confirmLabel,
  success,
  children,
  disabled = false,
  "aria-label": ariaLabel,
}: {
  action: () => Promise<ActionResult<unknown>>;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  success: string;
  children: ReactNode;
  disabled?: boolean | undefined;
  "aria-label"?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await callAction(action, CHECK_FIRST);
      setOpen(false);
      if (result.ok) {
        toast.success(success);
      } else {
        notifyFailure(result);
      }
    });

  return (
    <>
      <Button variant="dangerGhost" size="sm" disabled={disabled} aria-label={ariaLabel} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) {
            setOpen(next);
          }
        }}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        tone="danger"
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
