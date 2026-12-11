"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type ChatAttachment,
  type ChatConfig,
  type ChatConversation,
  type ChatMessage,
  lastServerId,
  mergeMessages,
  type StagedFile,
} from "@/components/support/chat-types";

const OPEN_POLL_MS = 3_000;
const CLOSED_POLL_MS = 30_000;

type ChatResponse = { conversation: ChatConversation | null; messages: ChatMessage[]; config?: ChatConfig; error?: string };

async function call(method: "GET" | "POST", url: string, body?: unknown): Promise<ChatResponse> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as ChatResponse;
  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong. Please try again.");
  }
  return data;
}

/** All chat state for the widget: polling, optimistic sends, uploads, read markers. */
export function useSupportChat(open: boolean) {
  const [config, setConfig] = useState<ChatConfig | null>(null);
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const apply = useCallback((data: ChatResponse) => {
    if (data.config) {
      setConfig(data.config);
    }
    if (data.conversation) {
      setConversation(data.conversation);
    }
    if (data.messages.length > 0) {
      setMessages((current) => mergeMessages(current, data.messages));
    }
  }, []);

  const poll = useCallback(async () => {
    const after = lastServerId(messagesRef.current);
    try {
      apply(await call("GET", `/bff/support${after ? `?after=${after}` : ""}`));
    } catch {
      // Polling is best-effort; the next tick retries.
    }
  }, [apply]);

  useEffect(() => {
    void poll();
  }, [poll]);

  useEffect(() => {
    if (!open && !conversation) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void poll();
      }
    }, open ? OPEN_POLL_MS : CLOSED_POLL_MS);
    return () => window.clearInterval(timer);
  }, [open, conversation, poll]);

  const newest = messages.at(-1)?.createdAt ?? null;
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (open && conversation && newest && newest !== reported.current) {
      reported.current = newest;
      void call("POST", "/bff/support", { action: "read" }).catch(() => undefined);
    }
  }, [open, conversation, newest]);

  /** Called by the widget when the window opens or closes, so the badge counts only later messages. */
  const markSeen = useCallback(() => setLastSeenAt(messagesRef.current.at(-1)?.createdAt ?? new Date().toISOString()), []);

  const unread = useMemo(() => {
    if (open) {
      return 0;
    }
    const since = lastSeenAt ?? conversation?.customerReadAt ?? "";
    return messages.filter((message) => message.author !== "customer" && message.createdAt > since).length;
  }, [messages, open, lastSeenAt, conversation]);

  const send = useCallback(
    async (text: string) => {
      const body = text.trim();
      const ready = staged.filter((file) => file.attachment).map((file) => file.attachment as ChatAttachment);
      if (!body && ready.length === 0) {
        return;
      }
      const clientMessageId = crypto.randomUUID();
      const optimistic: ChatMessage = {
        id: `local-${clientMessageId}`,
        clientMessageId,
        author: "customer",
        staffName: "",
        body,
        payload: null,
        createdAt: new Date().toISOString(),
        attachments: ready,
        pending: true,
      };
      setMessages((current) => [...current, optimistic]);
      setStaged([]);
      setError(null);
      setAwaitingReply(conversation === null || conversation.status === "bot");
      try {
        apply(
          await call("POST", "/bff/support", {
            action: "send",
            clientMessageId,
            body,
            attachmentIds: ready.map((file) => file.id),
            after: lastServerId(messagesRef.current),
          }),
        );
      } catch (caught) {
        setMessages((current) => current.map((message) => (message.id === optimistic.id ? { ...message, pending: false, failed: true } : message)));
        setError(caught instanceof Error ? caught.message : "Message not sent.");
      } finally {
        setAwaitingReply(false);
      }
    },
    [apply, conversation, staged],
  );

  const action = useCallback(
    async (body: Record<string, unknown>) => {
      setError(null);
      try {
        apply(await call("POST", "/bff/support", { ...body, after: lastServerId(messagesRef.current) }));
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        return false;
      }
    },
    [apply],
  );

  const addFiles = useCallback((files: readonly File[]) => {
    for (const file of files.slice(0, 5)) {
      const key = crypto.randomUUID();
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
      setStaged((current) => [...current, { key, name: file.name, previewUrl, attachment: null, error: null }].slice(-5));
      const form = new FormData();
      form.set("file", file);
      void fetch("/bff/support/upload", { method: "POST", body: form })
        .then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as { attachment?: ChatAttachment; error?: string };
          if (!response.ok || !data.attachment) {
            throw new Error(data.error ?? "Upload failed.");
          }
          setStaged((current) => current.map((item) => (item.key === key ? { ...item, attachment: data.attachment ?? null } : item)));
        })
        .catch((caught: unknown) => {
          const message = caught instanceof Error ? caught.message : "Upload failed.";
          setStaged((current) => current.map((item) => (item.key === key ? { ...item, error: message } : item)));
        });
    }
  }, []);

  const removeFile = useCallback((key: string) => {
    setStaged((current) => {
      const item = current.find((entry) => entry.key === key);
      if (item?.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return current.filter((entry) => entry.key !== key);
    });
  }, []);

  return { config, conversation, messages, awaitingReply, error, staged, unread, send, action, addFiles, removeFile, setError, markSeen };
}
