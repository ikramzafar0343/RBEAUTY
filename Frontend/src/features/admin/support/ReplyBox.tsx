"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { ChatComposer, type ComposerInsertion } from "@/components/support/chat-composer";
import type { ChatAttachment, StagedFile } from "@/components/support/chat-types";
import { Select } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { cn } from "@/lib/cn";

import { replyAction } from "./actions";

/** Staff composer: reply or internal note, saved replies, files (same 10 MB image/PDF rules as customers). */
export function ReplyBox({
  conversationId,
  savedReplies,
  onSent,
}: {
  conversationId: string;
  savedReplies: { id: string; title: string; body: string }[];
  onSent: (state: unknown) => void;
}) {
  const id = useId();
  const [internal, setInternal] = useState(false);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [sending, setSending] = useState(false);
  const [insertion, setInsertion] = useState<ComposerInsertion | null>(null);
  /** Message id of the last attempt: retrying the same reply reuses it, so it can never be sent twice. */
  const attempt = useRef<{ content: string; clientMessageId: string } | null>(null);

  const addFiles = (files: File[]) => {
    for (const file of files.slice(0, 5)) {
      const key = crypto.randomUUID();
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
      setStaged((current) => [...current, { key, name: file.name, previewUrl, attachment: null, error: null }].slice(-5));
      const form = new FormData();
      form.set("file", file);
      void fetch(`/bff/admin/support/upload?id=${conversationId}`, { method: "POST", body: form })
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
  };

  const send = async (text: string): Promise<boolean> => {
    const attachmentIds = staged.flatMap((file) => (file.attachment ? [file.attachment.id] : []));
    const message = { body: text.trim(), internal, attachmentIds };
    const content = JSON.stringify(message);
    if (attempt.current?.content !== content) {
      attempt.current = { content, clientMessageId: crypto.randomUUID() };
    }
    setSending(true);
    let result: Awaited<ReturnType<typeof replyAction>>;
    try {
      result = await replyAction(conversationId, { ...message, clientMessageId: attempt.current.clientMessageId });
    } catch {
      toast.error("The reply was not sent: no connection. Your text is still here, try again.");
      return false;
    } finally {
      setSending(false);
    }
    if (!result.ok) {
      notifyFailure(result);
      return false;
    }
    attempt.current = null;
    staged.forEach((file) => file.previewUrl && URL.revokeObjectURL(file.previewUrl));
    setStaged([]);
    onSent(result.data);
    return true;
  };

  return (
    <div className={cn("shrink-0 border-t border-(--a-border)", internal && "bg-(--a-warning-soft)")}>
      <div className="flex flex-wrap items-center gap-3 px-3 pt-2 text-[12.5px]">
        <div role="radiogroup" aria-label="Message type" className="flex gap-1">
          <button type="button" role="radio" aria-checked={!internal} onClick={() => setInternal(false)} className={cn("rounded-[7px] px-2.5 py-1", !internal && "bg-(--a-muted-bg) font-medium")}>
            Reply to customer
          </button>
          <button type="button" role="radio" aria-checked={internal} onClick={() => setInternal(true)} className={cn("rounded-[7px] px-2.5 py-1", internal && "bg-(--a-muted-bg) font-medium")}>
            Internal note
          </button>
        </div>
        {savedReplies.length > 0 ? (
          <>
            <label htmlFor={`${id}-saved`} className="sr-only">
              Insert a saved reply
            </label>
            <Select
              id={`${id}-saved`}
              className="ml-auto w-48"
              value=""
              onChange={(event) => {
                const reply = savedReplies.find((item) => item.id === event.target.value);
                if (reply) {
                  setInsertion((current) => ({ id: (current?.id ?? 0) + 1, text: reply.body }));
                }
              }}
            >
              <option value="">Saved replies…</option>
              {savedReplies.map((reply) => (
                <option key={reply.id} value={reply.id}>
                  {reply.title}
                </option>
              ))}
            </Select>
          </>
        ) : null}
      </div>
      <ChatComposer
        insertion={insertion}
        staged={staged}
        disabled={sending}
        onSend={send}
        onFiles={addFiles}
        onRemoveFile={(key) => setStaged((current) => current.filter((item) => item.key !== key))}
      />
    </div>
  );
}
