"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { usePreviewMode } from "./usePreviewMode";

export type PreviewDevice = "desktop" | "tablet" | "mobile";

/** Viewport each device renders at; desktop is scaled down to fit the pane. */
const DEVICE_WIDTH: Record<PreviewDevice, number> = { desktop: 1280, tablet: 820, mobile: 390 };

/**
 * Styles injected into the preview: hide consent/cursor chrome and outline the selected section.
 * Only a <style> element is added (React tolerates extra head nodes); page nodes are never
 * mutated, so hydration of the previewed page is unaffected.
 */
function applyPreviewStyles(doc: Document, selector: string | undefined): void {
  let style = doc.getElementById("rbeauty-editor-preview");
  if (!style) {
    style = doc.createElement("style");
    style.id = "rbeauty-editor-preview";
    doc.head.append(style);
  }
  const outline = selector ? `${selector} { outline: 2px solid #69262b !important; outline-offset: -2px; }` : "";
  style.textContent = `.cookie-banner, .cursor-dot { display: none !important; }\n${outline}`;
}

function scrollToSection(doc: Document, selector: string | undefined): void {
  if (selector) {
    doc.querySelector(selector)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}

/**
 * Centre pane: the storefront rendered in Draft Mode inside a same-origin iframe. Reloads after
 * each saved draft (`nonce`) keeping the scroll position, and scrolls to the selected section.
 */
export function PreviewPane({
  path,
  nonce,
  device,
  selector,
}: {
  path: string;
  nonce: number;
  device: PreviewDevice;
  selector: string | undefined;
}) {
  const ready = usePreviewMode();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const restoreScrollRef = useRef<number | null>(null);
  const selectorRef = useRef(selector);
  const [loading, setLoading] = useState(true);
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    setShownPath(path);
    setLoading(true);
  }
  const [stage, setStage] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setStage({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Saved draft changed: reload the page in place and return to the same scroll position.
  useEffect(() => {
    const win = frameRef.current?.contentWindow;
    if (nonce === 0 || !win) {
      return;
    }
    restoreScrollRef.current = win.scrollY;
    setLoading(true);
    win.location.reload();
  }, [nonce]);

  useEffect(() => {
    selectorRef.current = selector;
    const doc = frameRef.current?.contentDocument;
    if (doc?.readyState === "complete") {
      applyPreviewStyles(doc, selector);
      scrollToSection(doc, selector);
    }
  }, [selector]);

  const onLoad = useCallback(() => {
    setLoading(false);
    const frame = frameRef.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) {
      return;
    }
    applyPreviewStyles(doc, selectorRef.current);
    const top = restoreScrollRef.current;
    restoreScrollRef.current = null;
    if (top !== null) {
      frame.contentWindow?.scrollTo({ top, behavior: "instant" });
    } else {
      scrollToSection(doc, selectorRef.current);
    }
  }, []);

  const width = DEVICE_WIDTH[device];
  const scale = stage.width > 0 ? Math.min(1, (stage.width - (device === "desktop" ? 0 : 48)) / width) : 1;
  const frameHeight = scale > 0 ? (stage.height - (device === "desktop" ? 0 : 32)) / scale : stage.height;

  return (
    <div ref={stageRef} className="relative h-full min-h-0 w-full overflow-hidden bg-[#e9e4da]">
      {ready === "error" ? (
        <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-[13.5px] text-(--a-fg-2)">
          The preview could not start. Reload the page to try again.
        </p>
      ) : null}
      {ready === "ready" && stage.width > 0 ? (
        <div
          className={cn(
            "absolute left-1/2 origin-top overflow-hidden bg-white",
            device === "desktop" ? "top-0" : "top-4 rounded-[14px] shadow-(--a-shadow-pop) ring-1 ring-black/10",
          )}
          style={{ width, height: frameHeight, transform: `translateX(-50%) scale(${scale})` }}
        >
          <iframe
            ref={frameRef}
            src={path}
            title="Store preview"
            onLoad={onLoad}
            className="block h-full w-full border-0"
          />
        </div>
      ) : null}
      {loading && ready !== "error" ? (
        <div
          role="status"
          className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[12.5px] text-(--a-fg-2) shadow-(--a-shadow-card)"
        >
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-(--a-primary)" />
          Updating preview…
        </div>
      ) : null}
    </div>
  );
}
