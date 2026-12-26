"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";

import { SESSION_EXPIRED_MESSAGE } from "@/features/admin/model/actionResult";
import { type AdminAlerts, titleWithCount, totalAlerts } from "@/features/admin/model/alerts";
import { clearSessionExpired, notifySessionExpired } from "@/features/admin/ui/notifyFailure";
import { usePublicPathname } from "@/lib/use-public-pathname";

const POLL_MS = 45_000;
const TIMEOUT_MS = 10_000;
/** One missed poll is normal on a phone; after this many in a row the counts can't be trusted. */
const FAILURES_BEFORE_NOTICE = 3;

type AlertsState = { alerts: AdminAlerts | null; stale: boolean };

const AlertsContext = createContext<AlertsState>({ alerts: null, stale: false });

export function useAdminAlerts(): AlertsState {
  return useContext(AlertsContext);
}

/** Keeps "(3) " in front of the tab title, also after Next.js replaces the title on navigation. */
function useTitleCount(count: number) {
  useEffect(() => {
    const apply = () => {
      const title = titleWithCount(document.title, count);
      if (title !== document.title) {
        document.title = title;
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [count]);
}

/** Polls the alert counts while the tab is visible; also on navigation and when returning to the tab. */
export function AdminAlertsProvider({ children }: { children: ReactNode }) {
  const pathname = usePublicPathname();
  const [state, setState] = useState<AlertsState>({ alerts: null, stale: false });

  useEffect(() => {
    let stopped = false;
    let failures = 0;
    const load = async () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      try {
        const response = await fetch("/bff/admin/alerts", { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (stopped) {
          return;
        }
        if (response.status === 401) {
          notifySessionExpired(SESSION_EXPIRED_MESSAGE);
          return;
        }
        if (!response.ok) {
          throw new Error(`alerts ${response.status}`);
        }
        const alerts = (await response.json()) as AdminAlerts;
        failures = 0;
        clearSessionExpired();
        setState({ alerts, stale: false });
      } catch {
        failures += 1;
        if (!stopped && failures >= FAILURES_BEFORE_NOTICE) {
          setState((current) => ({ ...current, stale: true }));
        }
      }
    };
    const onVisible = () => void load();
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);

  useTitleCount(totalAlerts(state.alerts));

  return <AlertsContext value={state}>{children}</AlertsContext>;
}
