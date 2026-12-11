"use client";

import dynamic from "next/dynamic";

/** Keeps the chat out of the first-load bundle: it hydrates after the page, client-only. */
const ChatWidget = dynamic(() => import("@/features/support/chat-widget").then((module) => module.ChatWidget), { ssr: false });

export function ChatWidgetLoader() {
  return <ChatWidget />;
}
