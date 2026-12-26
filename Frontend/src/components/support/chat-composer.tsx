"use client";

import { type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent, useId, useRef, useState } from "react";

import { IconPaperclip, IconSend } from "@/components/icons/chat-icons";
import { IconClose, IconFile } from "@/components/icons/ui-icons";
import type { StagedFile } from "@/components/support/chat-types";
import { cn } from "@/lib/cn";

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

/** Text to add to the box (e.g. a saved reply); a new `id` inserts it once, after what is already typed. */
export type ComposerInsertion = { id: number; text: string };

/** Text box with paperclip, drag-and-drop and paste-to-attach. Enter sends, Shift+Enter adds a line. */
export function ChatComposer({
  staged,
  disabled,
  onSend,
  onFiles,
  onRemoveFile,
  insertion = null,
}: {
  insertion?: ComposerInsertion | null | undefined;
  staged: readonly StagedFile[];
  disabled: boolean;
  /** A promise of `false` means the message was not sent: the text then stays in the box. */
  onSend: (text: string) => Promise<boolean> | void;
  onFiles: (files: File[]) => void;
  onRemoveFile: (key: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [insertedId, setInsertedId] = useState<number | null>(null);
  if (insertion && insertion.id !== insertedId) {
    setInsertedId(insertion.id);
    setText((current) => (current.trim() ? `${current.trimEnd()}\n${insertion.text}` : insertion.text));
  }
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploading = staged.some((file) => !file.attachment && !file.error);
  const canSend = !disabled && !uploading && (text.trim().length > 0 || staged.some((file) => file.attachment));

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) {
      return;
    }
    const result = onSend(text);
    if (result && !(await result)) {
      return;
    }
    setText("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      void submit(event);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length > 0) {
      event.preventDefault();
      onFiles(files);
    }
  };

  const onDrop = (event: DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDragging(false);
    onFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <form
      className={cn("support-chat-composer", dragging && "is-dragging")}
      onSubmit={(event) => void submit(event)}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      {staged.length > 0 ? (
        <ul className="support-chat-staged" aria-label="Files to send">
          {staged.map((file) => (
            <li key={file.key} className={cn(file.error && "is-error")}>
              {file.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.previewUrl} alt="" />
              ) : (
                <IconFile className="size-4" />
              )}
              <span className="truncate">{file.error ?? (file.attachment ? file.name : `Uploading ${file.name}…`)}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onRemoveFile(file.key)}>
                <IconClose className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="support-chat-inputrow">
        <button type="button" className="support-chat-icon" aria-label="Add a photo or PDF" onClick={() => fileInput.current?.click()} disabled={disabled}>
          <IconPaperclip />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <label htmlFor={`${id}-text`} className="sr-only">
          Message
        </label>
        <textarea
          id={`${id}-text`}
          rows={1}
          maxLength={4000}
          value={text}
          placeholder="Write a message"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          disabled={disabled}
        />
        <button type="submit" className="support-chat-send" aria-label="Send" disabled={!canSend}>
          <IconSend />
        </button>
      </div>
    </form>
  );
}
