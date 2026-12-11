"use client";

import { useEffect, useRef } from "react";

import { IconPerson } from "@/components/icons/chat-icons";
import { IconClose } from "@/components/icons/ui-icons";
import { ChatComposer } from "@/components/support/chat-composer";
import { ContactCard, RatingCard } from "@/features/support/chat-forms";
import { ChatBubble } from "@/components/support/chat-message";
import { type ChatMessage, payloadOf, type QuickReply } from "@/components/support/chat-types";
import type { useSupportChat } from "@/features/support/use-support-chat";

type Chat = ReturnType<typeof useSupportChat>;

function statusLine(chat: Chat): string {
  const status = chat.conversation?.status ?? "bot";
  if (status === "waiting") {
    return "Waiting for the team · we reply right here";
  }
  if (status === "assigned" || status === "waiting_customer") {
    return `${chat.conversation?.assigneeName ?? "Our team"} is in the chat`;
  }
  if (status === "resolved" || status === "closed") {
    return "Solved · write again any time";
  }
  return chat.config?.assistantEnabled ? "Assistant replies straight away · team on hand 24/7" : "Our team replies right here";
}

function askSolved(messages: readonly ChatMessage[], status: string | undefined): boolean {
  const last = messages.at(-1);
  const intent = last ? payloadOf(last).intent : undefined;
  return (status ?? "bot") === "bot" && last?.author === "assistant" && intent !== undefined && !["unmatched", "handoff", "greeting"].includes(intent);
}

/** The open chat window: header, message log, contextual cards and the composer. */
export function ChatPanel({ chat, onClose }: { chat: Chat; onClose: () => void }) {
  const log = useRef<HTMLDivElement>(null);
  const status = chat.conversation?.status;
  const withPerson = status === "waiting" || status === "assigned" || status === "waiting_customer";
  const lastAssistant = [...chat.messages].reverse().find((message) => message.author !== "customer");

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat.messages.length, chat.awaitingReply]);

  const quick = (reply: QuickReply) => {
    if (reply.text === "I want to talk to a person") {
      void chat.action({ action: "handoff" });
      return;
    }
    void chat.send(reply.text);
  };

  return (
    <section className="support-chat-panel" role="dialog" aria-label="Chat with RBEAUTY support" aria-modal="false">
      <header className="support-chat-head">
        <div>
          <h2>RBEAUTY support</h2>
          <p aria-live="polite">{statusLine(chat)}</p>
        </div>
        {(status ?? "bot") === "bot" ? (
          <button type="button" className="support-chat-person" onClick={() => void chat.action({ action: "handoff" })}>
            <IconPerson />
            <span>Talk to a person</span>
          </button>
        ) : null}
        <button type="button" className="support-chat-icon" aria-label="Close chat" onClick={onClose}>
          <IconClose />
        </button>
      </header>

      <div ref={log} className="support-chat-log" role="log" aria-live="polite" aria-relevant="additions">
        {chat.messages.length === 0 && chat.config ? (
          <>
            <p className="support-chat-greeting">{chat.config.greeting}</p>
            <div className="support-chat-quick">
              {chat.config.quickReplies.map((reply) => (
                <button key={reply.label} type="button" onClick={() => quick(reply)}>
                  {reply.label}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {chat.messages.map((message) => (
          <ChatBubble
            key={message.id}
            message={message}
            fileBase="/bff/support/files"
            onQuickReply={message === lastAssistant && !chat.awaitingReply ? quick : undefined}
            onRetry={() => void chat.send(message.body)}
          />
        ))}
        {chat.awaitingReply ? (
          <p className="support-chat-typing" aria-label="Assistant is typing">
            <span />
            <span />
            <span />
          </p>
        ) : null}
        {askSolved(chat.messages, status) && !chat.awaitingReply ? (
          <div className="support-chat-solved">
            <span>Did this answer it?</span>
            <button type="button" onClick={() => void chat.action({ action: "solved", solved: true })}>
              Yes, thanks
            </button>
            <button type="button" onClick={() => void chat.action({ action: "solved", solved: false })}>
              No, I need a person
            </button>
          </div>
        ) : null}
        {withPerson && !chat.conversation?.customerEmail ? (
          <ContactCard onSave={(input) => chat.action({ action: "contact", ...input })} />
        ) : null}
        {(status === "resolved" || status === "closed") && !chat.conversation?.rating ? (
          <RatingCard onRate={(rating, comment) => chat.action({ action: "rating", rating, comment })} />
        ) : null}
      </div>

      {chat.error ? (
        <p className="support-chat-error" role="alert">
          {chat.error}
        </p>
      ) : null}
      <ChatComposer staged={chat.staged} disabled={false} onSend={(text) => void chat.send(text)} onFiles={chat.addFiles} onRemoveFile={chat.removeFile} />
    </section>
  );
}
