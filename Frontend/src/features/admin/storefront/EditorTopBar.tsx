"use client";

import { ArrowLeft, ExternalLink, Monitor, Smartphone, Tablet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/features/admin/ui/Button";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { cn } from "@/lib/cn";

import type { PreviewDevice } from "./PreviewPane";
import type { BusyAction, SaveState } from "./useStorefrontDraft";

const DEVICES: ReadonlyArray<{ id: PreviewDevice; label: string; Icon: typeof Monitor }> = [
  { id: "desktop", label: "Desktop", Icon: Monitor },
  { id: "tablet", label: "Tablet", Icon: Tablet },
  { id: "mobile", label: "Mobile", Icon: Smartphone },
];

type Status = { label: string; tone: "neutral" | "busy" | "warning" | "danger" | "success" };

export function draftStatus(saveState: SaveState, dirty: boolean, unpublished: boolean): Status {
  if (saveState === "conflict") {
    return { label: "Edited elsewhere", tone: "danger" };
  }
  if (saveState === "saving") {
    return { label: "Saving…", tone: "busy" };
  }
  if (saveState === "error") {
    return { label: "Not saved", tone: "danger" };
  }
  if (saveState === "invalid" && dirty) {
    return { label: "Not saved: check fields", tone: "danger" };
  }
  if (dirty) {
    return { label: "Unsaved changes", tone: "warning" };
  }
  return unpublished ? { label: "Saved draft", tone: "neutral" } : { label: "Live", tone: "success" };
}

const TONE_CLASS: Record<Status["tone"], string> = {
  neutral: "bg-(--a-info-soft) text-(--a-info)",
  busy: "bg-(--a-muted-bg) text-(--a-fg-2)",
  warning: "bg-(--a-warning-soft) text-(--a-warning)",
  danger: "bg-(--a-danger-soft) text-(--a-danger)",
  success: "bg-(--a-success-soft) text-(--a-success)",
};

export function EditorTopBar({
  status,
  device,
  onDevice,
  previewHref,
  dirty,
  canDiscard,
  canPublish,
  saving,
  busy,
  onSave,
  onDiscard,
  onPublish,
}: {
  status: Status;
  device: PreviewDevice;
  onDevice: (device: PreviewDevice) => void;
  previewHref: string;
  dirty: boolean;
  canDiscard: boolean;
  canPublish: boolean;
  saving: boolean;
  busy: BusyAction;
  onSave: () => void;
  onDiscard: () => Promise<void>;
  onPublish: () => void;
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-(--a-border) bg-(--a-surface) px-2 sm:px-3">
      <Link
        href="/admin"
        aria-label="Exit the editor"
        className="grid size-9 place-items-center rounded-[8px] text-(--a-fg-2) hover:bg-(--a-hover) focus-visible:outline-2 focus-visible:outline-(--a-primary)"
      >
        <ArrowLeft aria-hidden="true" className="size-[18px]" />
      </Link>
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="truncate text-[15px] font-semibold max-sm:sr-only">Online Store</h1>
        <span
          role="status"
          className={cn("shrink-0 rounded-full px-2 py-0.5 text-[12px] font-medium", TONE_CLASS[status.tone])}
        >
          {status.label}
        </span>
      </div>

      <div
        role="group"
        aria-label="Preview size"
        className="mx-auto hidden items-center rounded-[9px] border border-(--a-border) bg-(--a-subtle) p-0.5 lg:flex"
      >
        {DEVICES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={device === id}
            title={label}
            onClick={() => onDevice(id)}
            className={cn(
              "grid h-7 w-9 place-items-center rounded-[7px] text-(--a-fg-3) transition-colors focus-visible:outline-2 focus-visible:outline-(--a-primary)",
              device === id ? "bg-(--a-surface) text-(--a-fg) shadow-(--a-shadow-card)" : "hover:text-(--a-fg)",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
        {dirty ? (
          <Button size="sm" variant="ghost" onClick={onSave} disabled={saving || busy !== null} className="max-sm:hidden">
            Save
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="secondary"
          disabled={!canDiscard || busy !== null}
          onClick={() => setConfirmDiscard(true)}
        >
          Discard
        </Button>
        <a
          href={previewHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Preview in a new tab"
          title="Preview in a new tab"
          className="grid size-8 place-items-center rounded-[8px] border border-(--a-border-strong) bg-(--a-surface) text-(--a-fg-2) hover:bg-(--a-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--a-primary)"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
        <Button
          size="sm"
          variant="primary"
          disabled={!canPublish || busy !== null}
          aria-busy={busy === "publishing" || undefined}
          onClick={onPublish}
        >
          {busy === "publishing" ? "Publishing…" : "Publish"}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard all unpublished changes?"
        description="The editor goes back to what your live store shows now. This can’t be undone."
        confirmLabel="Discard changes"
        tone="danger"
        pending={busy === "discarding"}
        onConfirm={() => {
          void onDiscard().then(() => setConfirmDiscard(false));
        }}
      />
    </header>
  );
}
