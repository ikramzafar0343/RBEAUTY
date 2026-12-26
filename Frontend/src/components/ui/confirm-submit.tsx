"use client";

import { type ReactNode, useId, useState } from "react";

import { ModalDialog } from "@/components/ui/modal-dialog";

export function ConfirmSubmit({
  message,
  label,
  className,
  confirmLabel = "Confirm",
}: {
  message: string;
  label: ReactNode;
  className?: string;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const messageId = useId();
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <ModalDialog labelledBy={messageId} onClose={() => setOpen(false)}>
          <p id={messageId} className="confirm-dialog-copy">
            {message}
          </p>
          <div className="confirm-dialog-actions">
            <button type="submit" className="luxury-button-solid">
              {confirmLabel}
            </button>
            <button type="button" className="luxury-button-outline" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </ModalDialog>
      ) : null}
    </>
  );
}
