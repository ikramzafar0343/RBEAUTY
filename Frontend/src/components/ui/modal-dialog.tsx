"use client";

import { type ReactNode, useEffect, useRef } from "react";

import { lockScroll } from "@/lib/scroll-lock";

/**
 * Small centred dialog on the native <dialog> element: the browser keeps focus inside and closes on
 * Escape. Mount it to open, unmount to close; focus then returns to the control that opened it.
 */
export function ModalDialog({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const unlock = lockScroll();
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      dialog?.close();
      unlock();
      // The element is already removed here, so the browser cannot restore focus itself.
      if (opener instanceof HTMLElement) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The bag drawer behind also listens for Escape and Tab; those keys belong to this dialog.
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="confirm-dialog-body">{children}</div>
    </dialog>
  );
}
