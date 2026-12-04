"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";

import { lockScroll } from "@/lib/scroll-lock";

/**
 * Full-screen menu behaviour while open: body scroll lock, focus trap, Escape to close
 * (focus back to the toggle), and auto-close when the viewport reaches desktop width.
 * `releaseLock` is called once the exit animation finishes.
 */
export function useMobileMenuLock(
  open: boolean,
  setOpen: (open: boolean) => void,
  menuRef: RefObject<HTMLElement | null>,
  toggleRef: RefObject<HTMLButtonElement | null>,
) {
  const unlockScrollRef = useRef<(() => void) | null>(null);
  const generationRef = useRef(0);

  const releaseLock = useCallback((generation: number = generationRef.current) => {
    if (generation !== generationRef.current) {
      return;
    }
    unlockScrollRef.current?.();
    unlockScrollRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const generation = ++generationRef.current;
    if (!unlockScrollRef.current) {
      unlockScrollRef.current = lockScroll();
    }

    const menu = menuRef.current;
    const focusables = () =>
      menu
        ? [...menu.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter(
            (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1,
          )
        : [];

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !menu) {
        return;
      }
      const nodes = focusables();
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (nodes.length < 2 || !first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onResize = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        setOpen(false);
        releaseLock(generation);
      }
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.requestAnimationFrame(() => {
      const closeBtn = menu?.querySelector<HTMLElement>(".header-fullscreen-close");
      (closeBtn ?? focusables()[0])?.focus();
    });

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, releaseLock, setOpen, menuRef, toggleRef]);

  useEffect(
    () => () => {
      unlockScrollRef.current?.();
      unlockScrollRef.current = null;
    },
    [],
  );

  return releaseLock;
}
