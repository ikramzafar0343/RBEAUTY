"use client";

import { useEffect, useState } from "react";

export type PreviewModeState = "starting" | "ready" | "error";

/**
 * Enable/exit requests are chained so a quick unmount → remount (React Strict Mode, or leaving
 * and re-opening the editor) can never land "exit" after "enable".
 */
let queue: Promise<unknown> = Promise.resolve();

function enqueue(request: () => Promise<Response>): Promise<Response> {
  const next = queue.then(request, request);
  queue = next.catch(() => undefined);
  return next;
}

/**
 * Turns on Draft Mode for this browser while the editor is open (the preview iframe then
 * renders the unpublished draft) and turns it off again when the editor closes.
 */
export function usePreviewMode(): PreviewModeState {
  const [state, setState] = useState<PreviewModeState>("starting");

  useEffect(() => {
    let active = true;
    enqueue(() => fetch("/admin/preview", { method: "POST", credentials: "same-origin" })).then(
      (response) => {
        if (active) {
          setState(response.ok ? "ready" : "error");
        }
      },
      () => {
        if (active) {
          setState("error");
        }
      },
    );
    return () => {
      active = false;
      // Best effort: a leftover preview cookie only affects this admin's own browser, and the
      // storefront re-checks the admin session and MANAGE_CMS before ever serving the draft.
      void enqueue(() =>
        fetch("/admin/preview/exit", { method: "POST", credentials: "same-origin", keepalive: true }),
      ).catch(() => undefined);
    };
  }, []);

  return state;
}
