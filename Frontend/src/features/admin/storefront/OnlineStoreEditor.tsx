"use client";

import { ArrowLeft, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/features/admin/ui/Button";
import { UnsavedChangesGuard } from "@/features/admin/ui/UnsavedChangesGuard";
import { cn } from "@/lib/cn";

import { draftStatus, EditorTopBar } from "./EditorTopBar";
import type { DraftSnapshot, ProductOption } from "./model/editorState";
import { EDITOR_SECTIONS, type EditorSectionId } from "./model/sections";
import { type PreviewDevice, PreviewPane } from "./PreviewPane";
import { SectionNav } from "./SectionNav";
import { SECTION_SETTINGS } from "./settings/sectionSettings";
import { useStorefrontDraft } from "./useStorefrontDraft";

const HOME_PATH = "/";

/**
 * Online Store editor: sections (left), live draft preview (centre), settings for the selected
 * section (right). Edits autosave to the draft; Publish makes the draft live.
 */
export function OnlineStoreEditor({
  initial,
  productOptions,
  collectionOptions,
}: {
  initial: DraftSnapshot;
  productOptions: readonly ProductOption[];
  collectionOptions: readonly { slug: string; label: string }[];
}) {
  const draft = useStorefrontDraft(initial);
  const [selected, setSelected] = useState<EditorSectionId>("hero");
  const [mobilePane, setMobilePane] = useState<"list" | "settings">("list");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [previewPath, setPreviewPath] = useState(HOME_PATH);

  const section = EDITOR_SECTIONS.find((item) => item.id === selected) ?? EDITOR_SECTIONS[0];
  if (!section) {
    throw new Error("Online Store editor has no sections configured.");
  }
  const Settings = SECTION_SETTINGS[section.id];
  const unpublished = draft.dirty || draft.meta.hasUnpublishedChanges;
  const conflict = draft.saveState === "conflict";

  const selectSection = (id: EditorSectionId) => {
    const next = EDITOR_SECTIONS.find((item) => item.id === id);
    setSelected(id);
    setMobilePane("settings");
    if (next) {
      setPreviewPath(next.previewPath ?? HOME_PATH);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-(--a-canvas) text-(--a-fg)">
      <UnsavedChangesGuard when={draft.dirty || draft.saveState === "saving"} />
      <EditorTopBar
        status={draftStatus(draft.saveState, draft.dirty, draft.meta.hasUnpublishedChanges)}
        device={device}
        onDevice={setDevice}
        previewHref={previewPath}
        dirty={draft.dirty}
        canDiscard={unpublished}
        canPublish={unpublished && !conflict}
        saving={draft.saveState === "saving"}
        busy={draft.busy}
        onSave={() => void draft.save()}
        onDiscard={draft.discard}
        onPublish={() => void draft.publish()}
      />

      {conflict ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-(--a-border) bg-(--a-danger-soft) px-4 py-2.5 text-[13.5px] text-(--a-danger)"
        >
          <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            Someone else saved changes to the online store. Reload to continue from their version; your latest edits
            here will not be kept.
          </span>
          <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>
            Reload editor
          </Button>
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[248px_minmax(0,1fr)_360px]">
        <aside
          aria-label="Sections"
          className={cn(
            "min-h-0 overflow-y-auto border-r border-(--a-border) bg-(--a-surface)",
            mobilePane === "settings" && "max-lg:hidden",
          )}
        >
          <SectionNav selected={section.id} onSelect={selectSection} />
        </aside>

        <main aria-label="Preview" className="hidden min-h-0 lg:block">
          <PreviewPane
            path={previewPath}
            nonce={draft.previewNonce}
            device={device}
            selector={section.selector}
          />
        </main>

        <aside
          aria-labelledby="section-settings-title"
          className={cn(
            "flex min-h-0 flex-col border-l border-(--a-border) bg-(--a-surface)",
            mobilePane === "list" && "max-lg:hidden",
          )}
        >
          <div className="flex shrink-0 items-start gap-2 border-b border-(--a-border) px-3 py-3.5 lg:px-5">
            <button
              type="button"
              onClick={() => setMobilePane("list")}
              aria-label="Back to sections"
              className="grid size-8 shrink-0 place-items-center rounded-[8px] text-(--a-fg-2) hover:bg-(--a-hover) focus-visible:outline-2 focus-visible:outline-(--a-primary) lg:hidden"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <div className="min-w-0">
              <h2 id="section-settings-title" className="text-[15px] font-semibold">
                {section.label}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-(--a-fg-3)">{section.description}</p>
            </div>
          </div>
          <div key={section.id} className="min-h-0 flex-1 overflow-y-auto">
            <Settings
              document={draft.document}
              setContent={draft.setContent}
              setTheme={draft.setTheme}
              setCommerce={draft.setCommerce}
              previewPath={setPreviewPath}
              productOptions={productOptions}
              collectionOptions={collectionOptions}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
