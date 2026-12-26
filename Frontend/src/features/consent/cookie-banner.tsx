"use client";

import Link from "next/link";
import { useCallback, useState, useSyncExternalStore } from "react";

const KEY = "rbeauty-cookie-ok";
const GAP_PX = 12;

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getSnapshot() {
  return window.localStorage.getItem(KEY) !== "1";
}

function getServerSnapshot() {
  return false;
}

export function CookieBanner() {
  const storedVisible = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [dismissed, setDismissed] = useState(false);

  /** Tells the floating chat button how much room the notice takes (styles/storefront/15). */
  const publishHeight = useCallback((node: HTMLDivElement | null) => {
    if (!node) {
      return undefined;
    }
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--cookie-notice-space", `${node.offsetHeight + GAP_PX}px`);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--cookie-notice-space");
    };
  }, []);

  if (!storedVisible || dismissed) {
    return null;
  }

  return (
    <div ref={publishHeight} className="cookie-banner" role="region" aria-label="Cookie notice">
      <p>
        We use essential cookies for your session, bag, and wishlist. See our{" "}
        <Link href="/privacy">privacy policy</Link>.
      </p>
      <button
        type="button"
        className="luxury-button-solid"
        onClick={() => {
          window.localStorage.setItem(KEY, "1");
          setDismissed(true);
        }}
      >
        Accept
      </button>
    </div>
  );
}
