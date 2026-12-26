"use client";

import { ArrowLeft, CheckCheck, Hand, StickyNote } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ChatBubble } from "@/components/support/chat-message";
import type { ChatMessage } from "@/components/support/chat-types";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { Badge } from "@/features/admin/ui/Badge";
import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { claimAction, markReadAction, setStatusAction } from "./actions";
import { ReplyBox } from "./ReplyBox";
import { REASON_LABEL, STATUS_LABEL } from "./support-model";

type Conversation = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  assigneeName: string | null;
  handoffReason: string | null;
  handoffSummary: string | null;
  verifiedOrderNumber: string | null;
  rating: string | null;
  ratingComment: string | null;
  botMessageCount: number;
};
type StaffMessage = ChatMessage & { internal: boolean };
type State = { conversation: Conversation; messages: StaffMessage[] };

const POLL_MS = 3_000;

/** One chat for staff: details, handoff summary, full log with internal notes, and the reply box. */
export function ConversationView({
  id,
  savedReplies,
  onBack,
  onChanged,
}: {
  id: string;
  savedReplies: { id: string; title: string; body: string }[];
  onBack: () => void;
  onChanged: () => void;
}) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | undefined>(undefined);

  const apply = useCallback((next: State, replace: boolean) => {
    setState((current) => {
      if (replace || !current) {
        return next;
      }
      const known = new Set(current.messages.map((message) => message.id));
      return { conversation: next.conversation, messages: [...current.messages, ...next.messages.filter((message) => !known.has(message.id))] };
    });
    const newest = next.messages.at(-1)?.id;
    if (newest) {
      lastId.current = newest;
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const after = lastId.current ? `&after=${lastId.current}` : "";
      const response = await fetch(`/bff/admin/support?id=${id}${after}`, { cache: "no-store" });
      const data = (await response.json()) as State | { error: string };
      if (!response.ok || !("conversation" in data)) {
        throw new Error("error" in data ? data.error : "Could not load this chat.");
      }
      apply(data, false);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load this chat.");
    }
  }, [apply, id]);

  useEffect(() => {
    void poll();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void poll();
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [poll]);

  const count = state?.messages.length ?? 0;
  useEffect(() => {
    if (count > 0) {
      log.current?.scrollTo({ top: log.current.scrollHeight });
      void callAction(() => markReadAction(id)).then(() => onChanged());
    }
  }, [count, id, onChanged]);

  const run = async (work: () => Promise<ActionResult<State>>, success: string) => {
    setBusy(true);
    const result = await callAction(work, CHECK_FIRST);
    setBusy(false);
    if (!result.ok) {
      notifyFailure(result);
      return false;
    }
    lastId.current = undefined;
    apply(result.data, true);
    onChanged();
    toast.success(success);
    return true;
  };

  if (!state) {
    return <p className="p-6 text-[13px] text-(--a-fg-3)">{error ?? "Loading chat…"}</p>;
  }
  const { conversation } = state;
  const status = STATUS_LABEL[conversation.status] ?? { label: conversation.status, tone: "neutral" as const };
  const open = conversation.status !== "resolved" && conversation.status !== "closed";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-start gap-3 border-b border-(--a-border) p-3">
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Back to chats" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold">{conversation.customerName || "Visitor"}</h2>
            <Badge tone={status.tone}>{status.label}</Badge>
            {conversation.assigneeName ? <span className="text-[12px] text-(--a-fg-3)">Handled by {conversation.assigneeName}</span> : null}
          </div>
          <p className="mt-0.5 text-[12.5px] text-(--a-fg-2)">
            {[conversation.customerEmail, conversation.customerPhone, conversation.verifiedOrderNumber && `Order ${conversation.verifiedOrderNumber}`]
              .filter(Boolean)
              .join(" · ") || "No contact details yet"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {open && !conversation.assigneeName ? (
            <Button size="sm" disabled={busy} onClick={() => void run(() => claimAction(id), "You're on this chat")}>
              <Hand /> Take chat
            </Button>
          ) : null}
          {open ? (
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(() => setStatusAction(id, "resolved"), "Marked as solved")}>
              <CheckCheck /> Mark solved
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => void run(() => setStatusAction(id, "assigned"), "Chat reopened")}>
              Reopen
            </Button>
          )}
        </div>
      </header>

      {conversation.handoffSummary ? (
        <details className="max-h-24 shrink-0 overflow-y-auto border-b lg:max-h-36 border-(--a-border) bg-(--a-subtle) px-4 py-2 text-[12.5px]" open={conversation.status === "waiting"}>
          <summary className="cursor-pointer font-medium">
            Handoff: {REASON_LABEL[conversation.handoffReason ?? ""] ?? "from assistant"} · {conversation.botMessageCount} assistant answers
          </summary>
          <p className="mt-1.5 whitespace-pre-wrap text-(--a-fg-2)">{conversation.handoffSummary}</p>
        </details>
      ) : null}

      <div ref={log} className="support-chat-log min-h-0 flex-1 bg-(--a-surface)" role="log" aria-live="polite">
        {state.messages.map((message) =>
          message.internal ? (
            <div key={message.id} className="mx-auto w-full max-w-[90%] rounded-[8px] border border-dashed border-(--a-warning) bg-(--a-warning-soft) px-3 py-2 text-[12.5px]">
              <p className="flex items-center gap-1.5 font-medium">
                <StickyNote aria-hidden="true" className="size-3.5" /> Note by {message.staffName} · only staff see this
              </p>
              <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
            </div>
          ) : (
            <ChatBubble key={message.id} message={message} perspective="staff" fileBase="/bff/admin/support/files" />
          ),
        )}
        {conversation.rating ? (
          <p className="support-chat-system">
            Customer rated this chat {conversation.rating === "good" ? "helpful" : "not helpful"}
            {conversation.ratingComment ? `: “${conversation.ratingComment}”` : ""}
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="shrink-0 px-4 py-1 text-[12.5px] text-(--a-danger)">
          {error}
        </p>
      ) : null}
      <ReplyBox conversationId={id} savedReplies={savedReplies} onSent={(next) => {
        lastId.current = undefined;
        apply(next as State, true);
        onChanged();
      }} />
    </div>
  );
}
