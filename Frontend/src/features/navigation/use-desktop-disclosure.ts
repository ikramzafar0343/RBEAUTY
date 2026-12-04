"use client";

import {
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { INTENT_CLOSE_MS, INTENT_OPEN_MS } from "@/features/navigation/header-nav-model";

/**
 * Desktop mega-menu disclosure: hover intent timers, keyboard toggling, and closing on
 * outside pointer / Escape (focus returns to the trigger).
 */
export function useDesktopDisclosure(rootRef: RefObject<HTMLElement | null>, pathname: string) {
  const [openId, setOpenId] = useState<string | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Escape returns focus to the trigger; that focus must not reopen the panel. */
  const suppressFocusOpenRef = useRef(false);

  const clearIntentTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const open = useCallback(
    (id: string, immediate = false) => {
      clearIntentTimers();
      if (immediate) {
        setOpenId(id);
        return;
      }
      openTimerRef.current = setTimeout(() => {
        setOpenId(id);
        openTimerRef.current = null;
      }, INTENT_OPEN_MS);
    },
    [clearIntentTimers],
  );

  const close = useCallback(
    (immediate = false) => {
      clearIntentTimers();
      if (immediate) {
        setOpenId(null);
        return;
      }
      closeTimerRef.current = setTimeout(() => {
        setOpenId(null);
        closeTimerRef.current = null;
      }, INTENT_CLOSE_MS);
    },
    [clearIntentTimers],
  );

  /** Keep the current panel open (pointer or focus moved into it). */
  const keepOpen = useCallback(
    (id: string) => {
      clearIntentTimers();
      setOpenId(id);
    },
    [clearIntentTimers],
  );

  useEffect(() => {
    clearIntentTimers();
  }, [pathname, clearIntentTimers]);

  useEffect(() => clearIntentTimers, [clearIntentTimers]);

  useEffect(() => {
    if (!openId) {
      return undefined;
    }
    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        close(true);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const activeId = openId;
        close(true);
        suppressFocusOpenRef.current = true;
        document.querySelector<HTMLElement>(`[data-header-disclosure="${activeId}"]`)?.focus();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openId, close, rootRef]);

  const openFromFocus = (id: string) => {
    if (suppressFocusOpenRef.current) {
      suppressFocusOpenRef.current = false;
      return;
    }
    open(id);
  };

  const onBlur = (event: ReactFocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && rootRef.current?.contains(next)) {
      clearIntentTimers();
      return;
    }
    close(false);
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (openId === id) {
        close(true);
      } else {
        open(id, true);
      }
    }
  };

  return { openId, setOpenId, open, openFromFocus, close, keepOpen, onBlur, onTriggerKeyDown };
}
