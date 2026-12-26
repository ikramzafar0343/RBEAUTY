"use client";

import { CircleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "./Button";

/**
 * Shopify-style contextual save bar: slides over the admin top bar while a form has unsaved
 * changes, so Save/Discard are always one click away wherever the user has scrolled.
 */
export function ContextualSaveBar({
  visible,
  message = "Unsaved changes",
  saving,
  blocked = false,
  saveLabel = "Save",
  onSave,
  onDiscard,
}: {
  visible: boolean;
  message?: string | undefined;
  saving: boolean;
  /** Saving has to wait (e.g. for a photo upload); say why in `message`. */
  blocked?: boolean | undefined;
  saveLabel?: string | undefined;
  onSave: () => void;
  onDiscard: () => void;
}) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          role="region"
          aria-label="Unsaved changes"
          initial={{ y: "-100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 460, damping: 38 }}
          className="fixed inset-x-0 top-0 z-40 flex h-(--a-topbar-h) items-center gap-3 bg-[#241d1b] px-4 text-white shadow-[0_6px_20px_rgba(36,29,27,0.25)] sm:px-6 lg:left-(--a-sidebar-w)"
        >
          <p className="flex min-w-0 flex-1 items-center gap-2 text-[14px] font-medium">
            <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-[#e9b8b2]" />
            <span className="truncate">{message}</span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDiscard}
            disabled={saving}
            className="text-white hover:bg-white/10 hover:text-white"
          >
            Discard
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onSave}
            disabled={saving || blocked}
            aria-busy={saving || undefined}
            className="min-w-20 bg-white text-(--a-primary) shadow-none hover:bg-[#f4e9e8]"
          >
            {saving ? "Saving…" : saveLabel}
          </Button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
