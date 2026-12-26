"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { CommerceSettings } from "@/constants/commerce";
import type { StorefrontTheme } from "@/constants/storefront";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { discardStorefrontDraftAction, publishStorefrontAction, saveStorefrontDraftAction } from "./actions";
import type { ContentUpdater, DraftMeta, DraftSnapshot, StorefrontDocument } from "./model/editorState";

/** Quiet period after the last edit before the draft autosaves. */
const AUTOSAVE_DELAY_MS = 1_200;
/** After a failed save, wait longer before retrying on its own. */
const RETRY_DELAY_MS = 10_000;

/** `invalid`: a field needs fixing; retrying the same text cannot succeed. */
export type SaveState = "idle" | "saving" | "error" | "invalid" | "conflict";
export type BusyAction = "publishing" | "discarding" | null;

/**
 * Owns the Online Store draft: local edits, debounced autosave with optimistic locking
 * (`version`), publish and discard. `previewNonce` bumps whenever the saved draft changes so the
 * live preview reloads.
 */
export function useStorefrontDraft(initial: DraftSnapshot) {
  const [document, setDocument] = useState<StorefrontDocument>(initial.document);
  const [meta, setMeta] = useState<DraftMeta>(initial);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial.document));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [busy, setBusy] = useState<BusyAction>(null);
  const [previewNonce, setPreviewNonce] = useState(0);

  const documentRef = useRef(document);
  const savedJsonRef = useRef(savedJson);
  const versionRef = useRef(initial.version);
  const rejectedJsonRef = useRef<string | null>(null);
  const inFlightRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    documentRef.current = document;
  }, [document]);

  const documentJson = useMemo(() => JSON.stringify(document), [document]);
  const dirty = documentJson !== savedJson;

  const markSaved = useCallback((json: string, next: DraftMeta) => {
    versionRef.current = next.version;
    savedJsonRef.current = json;
    setSavedJson(json);
    setMeta(next);
    setPreviewNonce((value) => value + 1);
  }, []);

  /** Save the latest document if it changed. Saves never overlap; returns false on failure. */
  const save = useCallback(async (): Promise<boolean> => {
    if (inFlightRef.current) {
      await inFlightRef.current;
    }
    const snapshot = documentRef.current;
    const json = JSON.stringify(snapshot);
    if (json === savedJsonRef.current) {
      return true;
    }
    const run = (async () => {
      setSaveState("saving");
      const result = await callAction(() => saveStorefrontDraftAction(snapshot, versionRef.current));
      if (result.ok) {
        markSaved(json, result.data);
        setSaveState("idle");
        return true;
      }
      rejectedJsonRef.current = result.kind === "validation" ? json : null;
      setSaveState(result.kind === "conflict" ? "conflict" : result.kind === "validation" ? "invalid" : "error");
      if (result.kind !== "conflict") {
        notifyFailure(result);
      }
      return false;
    })();
    inFlightRef.current = run;
    try {
      return await run;
    } finally {
      if (inFlightRef.current === run) {
        inFlightRef.current = null;
      }
    }
  }, [markSaved]);

  useEffect(() => {
    if (!dirty || saveState === "conflict" || busy || documentJson === rejectedJsonRef.current) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => void save(),
      saveState === "error" ? RETRY_DELAY_MS : AUTOSAVE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [documentJson, dirty, saveState, busy, save]);

  const setContent = useCallback<ContentUpdater>((key, value) => {
    setDocument((current) => ({
      ...current,
      content: {
        ...current.content,
        [key]: typeof value === "function" ? value(current.content[key]) : value,
      },
    }));
  }, []);

  const setTheme = useCallback((patch: Partial<StorefrontTheme>) => {
    setDocument((current) => ({ ...current, theme: { ...current.theme, ...patch } }));
  }, []);

  const setCommerce = useCallback((patch: Partial<CommerceSettings>) => {
    setDocument((current) => ({ ...current, commerce: { ...current.commerce, ...patch } }));
  }, []);

  const publish = useCallback(async () => {
    setBusy("publishing");
    try {
      if (!(await save())) {
        return;
      }
      const result = await callAction(() => publishStorefrontAction(versionRef.current), CHECK_FIRST);
      if (result.ok) {
        versionRef.current = result.data.version;
        setMeta(result.data);
        setPreviewNonce((value) => value + 1);
        toast.success("Published. Your store is now showing these changes.");
        return;
      }
      if (result.kind === "conflict") {
        setSaveState("conflict");
      }
      notifyFailure(result);
    } finally {
      setBusy(null);
    }
  }, [save]);

  const discard = useCallback(async () => {
    setBusy("discarding");
    try {
      if (inFlightRef.current) {
        await inFlightRef.current;
      }
      const result = await callAction(() => discardStorefrontDraftAction(), CHECK_FIRST);
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      const json = JSON.stringify(result.data.document);
      documentRef.current = result.data.document;
      setDocument(result.data.document);
      markSaved(json, result.data);
      setSaveState("idle");
      toast.success("Changes discarded. The editor now matches your live store.");
    } finally {
      setBusy(null);
    }
  }, [markSaved]);

  return {
    document,
    meta,
    dirty,
    saveState,
    busy,
    previewNonce,
    save,
    publish,
    discard,
    setContent,
    setTheme,
    setCommerce,
  };
}
