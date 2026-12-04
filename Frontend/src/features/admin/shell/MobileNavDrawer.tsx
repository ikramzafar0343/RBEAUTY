"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import type { AdminNavGroup } from "@/features/admin/model/navigation";
import { Button } from "@/features/admin/ui/Button";

import { AdminBrand } from "./AdminBrand";
import { AdminNavList } from "./AdminNavList";

export function MobileNavDrawer({
  open,
  onOpenChange,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: readonly AdminNavGroup[];
}) {
  const close = () => onOpenChange(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[70] bg-[rgba(36,29,27,0.4)] lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount>
              <motion.div
                className="admin-root fixed inset-y-0 left-0 z-[71] flex min-h-0 w-[min(82vw,300px)] flex-col bg-[#efebe3] shadow-(--a-shadow-pop) focus:outline-none lg:hidden"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 38 }}
              >
                <DialogPrimitive.Title className="sr-only">Admin navigation</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  Jump to another section of the RBEAUTY Admin.
                </DialogPrimitive.Description>
                <div className="flex h-(--a-topbar-h) items-center justify-between px-4">
                  <AdminBrand onNavigate={close} />
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="icon" aria-label="Close navigation">
                      <X />
                    </Button>
                  </DialogPrimitive.Close>
                </div>
                <div className="flex-1 overflow-y-auto px-3 pt-2 pb-6">
                  <AdminNavList groups={groups} layoutId="admin-nav-active-drawer" onNavigate={close} />
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        ) : null}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
