"use client";

import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useRef } from "react";

import { cn } from "@/lib/cn";

import { Button } from "./Button";

const overlayMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.16 },
};

const panelMotion = {
  initial: { opacity: 0, y: 10, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 6, scale: 0.98 },
  transition: { type: "spring" as const, stiffness: 420, damping: 34 },
};

const overlayClass = "fixed inset-0 z-[80] bg-[rgba(36,29,27,0.42)] backdrop-blur-[2px]";
const panelClass =
  "admin-root relative min-h-0 w-full max-w-md rounded-[16px] border border-(--a-border) bg-(--a-surface) p-0 shadow-(--a-shadow-pop) focus:outline-none";

/**
 * These dialogs open from state, without a Radix trigger, so Radix can't tell where focus came from
 * and drops it on close. Remembers the opener and gives it back.
 */
function useReturnFocus() {
  const opener = useRef<Element | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      if (opener.current instanceof HTMLElement && opener.current.isConnected) {
        opener.current.focus();
      }
    },
  };
}

/** Controlled modal dialog with animated enter/exit. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  const returnFocus = useReturnFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div className={overlayClass} {...overlayMotion} />
            </DialogPrimitive.Overlay>
            <div className="pointer-events-none fixed inset-0 z-[81] grid place-items-center p-4">
              <DialogPrimitive.Content asChild forceMount {...returnFocus}>
                <motion.div className={cn(panelClass, "pointer-events-auto", className)} {...panelMotion}>
                  <div className="flex items-start justify-between gap-4 px-6 pt-5">
                    <div>
                      <DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>
                      {description ? (
                        <DialogPrimitive.Description className="mt-1 text-[13.5px] text-(--a-fg-2)">
                          {description}
                        </DialogPrimitive.Description>
                      ) : null}
                    </div>
                    <DialogPrimitive.Close asChild>
                      <Button variant="ghost" size="icon" aria-label="Close" className="-mt-1 -mr-2">
                        <X />
                      </Button>
                    </DialogPrimitive.Close>
                  </div>
                  <div className="px-6 pt-4 pb-6">{children}</div>
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        ) : null}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/** Confirmation for consequential actions; `onConfirm` runs the action (the dialog stays mounted while pending). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** Extra content between the description and the buttons, e.g. a choice. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string | undefined;
  tone?: "primary" | "danger" | undefined;
  pending?: boolean | undefined;
  onConfirm: () => void;
}) {
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <AlertDialog.Portal forceMount>
            <AlertDialog.Overlay asChild forceMount>
              <motion.div className={overlayClass} {...overlayMotion} />
            </AlertDialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-[81] grid place-items-center p-4">
              <AlertDialog.Content asChild forceMount {...returnFocus}>
                <motion.div className={cn(panelClass, "pointer-events-auto")} {...panelMotion}>
                  <div className="px-6 pt-5 pb-6">
                    <AlertDialog.Title className="text-[17px] font-semibold">{title}</AlertDialog.Title>
                    <AlertDialog.Description className="mt-1.5 text-[14px] text-(--a-fg-2)">
                      {description}
                    </AlertDialog.Description>
                    {children}
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                      <AlertDialog.Cancel asChild>
                        <Button variant="secondary" disabled={pending}>
                          {cancelLabel}
                        </Button>
                      </AlertDialog.Cancel>
                      <Button
                        variant={tone === "danger" ? "danger" : "primary"}
                        disabled={pending}
                        aria-busy={pending || undefined}
                        onClick={onConfirm}
                      >
                        {pending ? "Working…" : confirmLabel}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              </AlertDialog.Content>
            </div>
          </AlertDialog.Portal>
        ) : null}
      </AnimatePresence>
    </AlertDialog.Root>
  );
}
