"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "./Dialog";

function isPlainLeftClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/**
 * While `when` is true: warns on tab close/reload (native prompt) and intercepts in-app link
 * clicks with a confirmation dialog, so unsaved edits are never lost silently.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!when) {
      return undefined;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event) || !(event.target instanceof Element)) {
        return;
      }
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }
      const url = new URL(anchor.href, window.location.href);
      const sameDocument = url.pathname === window.location.pathname && url.search === window.location.search;
      if (url.origin !== window.location.origin || sameDocument) {
        return;
      }
      // Capture phase on document runs before React's root listener, so Next's <Link> never navigates.
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [when]);

  return (
    <ConfirmDialog
      open={pendingHref !== null}
      onOpenChange={(open) => {
        if (!open) {
          setPendingHref(null);
        }
      }}
      title="Leave without saving?"
      description="You have unsaved changes on this page. If you leave now, they'll be lost."
      confirmLabel="Leave page"
      tone="danger"
      onConfirm={() => {
        const href = pendingHref;
        setPendingHref(null);
        if (href) {
          router.push(href);
        }
      }}
    />
  );
}
