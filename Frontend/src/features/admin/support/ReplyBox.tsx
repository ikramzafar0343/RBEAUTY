"use client";

import { useId, useState } from "react";
import { toast } from "sonner";

import { ChatComposer } from "@/components/support/chat-composer";
import type { ChatAttachment, StagedFile } from "@/components/support/chat-types";
import { Select } from "@/features/admin/ui/Field";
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
  const [composerKey, setComposerKey] = useState(0);
  const [prefill, setPrefill] = useState("");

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

  const send = async (text: string) => {
    const attachmentIds = staged.flatMap((file) => (file.attachment ? [file.attachment.id] : []));
    setSending(true);
    const result = await replyAction(conversationId, { clientMessageId: crypto.randomUUID(), body: text.trim(), internal, attachmentIds });
    setSending(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    staged.forEach((file) => file.previewUrl && URL.revokeObjectURL(file.previewUrl));
    setStaged([]);
    setPrefill("");
    onSent(result.data);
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
                  setPrefill(reply.body);
                  setComposerKey((value) => value + 1);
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
        key={composerKey}
        initialText={prefill}
        staged={staged}
        disabled={sending}
        onSend={(text) => void send(text)}
        onFiles={addFiles}
        onRemoveFile={(key) => setStaged((current) => current.filter((item) => item.key !== key))}
      />
    </div>
  );
}
