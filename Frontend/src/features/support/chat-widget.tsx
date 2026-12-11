"use client";

import { useEffect, useState } from "react";

import { IconChat } from "@/components/icons/chat-icons";
import { ChatPanel } from "@/features/support/chat-panel";
import { useSupportChat } from "@/features/support/use-support-chat";

/** Floating help button + chat window. Hidden entirely when admin switches the widget off. */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const chat = useSupportChat(open);
  const { markSeen } = chat;

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        markSeen();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, markSeen]);

  if (!chat.config?.widgetEnabled) {
    return null;
  }
  return (
    <div className="support-chat">
      {open ? <ChatPanel
          chat={chat}
          onClose={() => {
            chat.markSeen();
            setOpen(false);
          }}
        /> : null}
      <button
        type="button"
        className="support-chat-launcher"
        aria-expanded={open}
        aria-label={open ? "Close chat" : chat.unread > 0 ? `Chat with us, ${chat.unread} new` : "Chat with us"}
        onClick={() => {
          chat.markSeen();
          setOpen((value) => !value);
        }}
      >
        <IconChat />
        <span className="support-chat-launcher-label">{open ? "Close" : "Help"}</span>
        {chat.unread > 0 && !open ? <span className="support-chat-badge">{chat.unread > 9 ? "9+" : chat.unread}</span> : null}
      </button>
    </div>
  );
}
