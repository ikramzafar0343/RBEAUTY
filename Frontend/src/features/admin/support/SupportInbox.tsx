"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/features/admin/ui/Badge";
import { Input } from "@/features/admin/ui/Field";
import { cn } from "@/lib/cn";
import { usePublicPathname } from "@/lib/use-public-pathname";

import { ConversationView } from "./ConversationView";
import { INBOX_TABS, type InboxTabId, REASON_LABEL, relativeTime, STATUS_LABEL } from "./support-model";
import { useFillViewport } from "./use-fill-viewport";

export type InboxRow = {
  id: string;
  customerName: string;
  customerEmail: string;
  status: string;
  assigneeName: string | null;
  mine: boolean;
  handoffReason: string | null;
  lastMessageAt: string;
  preview: string;
  unread: boolean;
};

const LIST_POLL_MS = 5_000;

/** Two-pane inbox: conversation list (tabs + search) and the open chat. Selection lives in `?c=`. */
export function SupportInbox({ initial, savedReplies }: { initial: InboxRow[]; savedReplies: { id: string; title: string; body: string }[] }) {
  const router = useRouter();
  const pathname = usePublicPathname();
  const params = useSearchParams();
  const selected = params.get("c");
  const [shell, shellHeight] = useFillViewport<HTMLDivElement>();
  const [tab, setTab] = useState<InboxTabId>("open");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState(initial);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/bff/admin/support?tab=${tab}&search=${encodeURIComponent(search)}`, { cache: "no-store" });
      const data = (await response.json()) as InboxRow[] | { error: string };
      if (!response.ok || !Array.isArray(data)) {
        throw new Error("error" in data ? data.error : "Could not load chats.");
      }
      setRows(data);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load chats.");
    }
  }, [tab, search]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), search ? 250 : 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, LIST_POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [load, search]);

  const refreshList = useCallback(() => void load(), [load]);

  const select = (id: string | null) => router.replace(id ? `${pathname}?c=${id}` : pathname, { scroll: false });

  return (
    <div
      ref={shell}
      style={{ height: shellHeight ?? undefined }}
      className="grid h-[calc(100dvh-14rem)] min-h-[360px] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-[12px] border border-(--a-border) bg-(--a-surface) lg:grid-cols-[340px_minmax(0,1fr)]"
    >
      <aside className={cn("flex min-h-0 min-w-0 flex-col border-(--a-border) lg:border-r", selected && "hidden lg:flex")}>
        <div className="flex flex-col gap-2 border-b border-(--a-border) p-3">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--a-fg-3)" />
            <label htmlFor="support-search" className="sr-only">
              Search chats
            </label>
            <Input
              id="support-search"
              className="pl-9"
              placeholder="Name, email, phone or order"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div role="tablist" aria-label="Chat filters" className="flex flex-wrap gap-1">
            {INBOX_TABS.map((item) => (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "rounded-[7px] px-2.5 py-1 text-[12.5px] text-(--a-fg-2) hover:bg-(--a-hover)",
                  tab === item.id && "bg-(--a-muted-bg) font-medium text-(--a-fg)",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {loadError ? (
          <p role="alert" className="p-3 text-[13px] text-(--a-danger)">
            {loadError}
          </p>
        ) : null}
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {rows.length === 0 ? <li className="p-6 text-center text-[13px] text-(--a-fg-3)">No chats here.</li> : null}
          {rows.map((row) => {
            const status = STATUS_LABEL[row.status] ?? { label: row.status, tone: "neutral" as const };
            return (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => select(row.id)}
                  aria-current={selected === row.id ? "true" : undefined}
                  className={cn(
                    "flex w-full flex-col gap-1 border-b border-(--a-border) px-3 py-2.5 text-left hover:bg-(--a-hover)",
                    selected === row.id && "bg-(--a-muted-bg)",
                  )}
                >
                  <span className="flex items-center gap-2">
                    {row.unread ? <span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-(--a-primary)" /> : null}
                    <span className={cn("min-w-0 flex-1 truncate text-[13.5px]", row.unread && "font-semibold")}>
                      {row.customerName || row.customerEmail || "Visitor"}
                    </span>
                    <span className="text-[12px] text-(--a-fg-3)">{relativeTime(row.lastMessageAt)}</span>
                  </span>
                  <span className="block max-w-full truncate text-[12.5px] text-(--a-fg-2)">{row.preview || "—"}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {row.handoffReason && row.status === "waiting" ? (
                      <span className="text-[11.5px] text-(--a-fg-3)">{REASON_LABEL[row.handoffReason] ?? row.handoffReason}</span>
                    ) : null}
                    {row.assigneeName ? <span className="text-[11.5px] text-(--a-fg-3)">· {row.mine ? "You" : row.assigneeName}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
      <section className={cn("flex min-h-0 min-w-0 flex-col", !selected && "hidden lg:flex")}>
        {selected ? (
          <ConversationView key={selected} id={selected} savedReplies={savedReplies} onBack={() => select(null)} onChanged={refreshList} />
        ) : (
          <div className="grid h-full place-items-center p-10 text-center text-[13.5px] text-(--a-fg-3)">
            Choose a chat on the left. Customers who asked for a person show under “Waiting”.
          </div>
        )}
      </section>
    </div>
  );
}
