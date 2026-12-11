"use client";

import { type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent, useId, useRef, useState } from "react";

import { IconPaperclip, IconSend } from "@/components/icons/chat-icons";
import { IconClose, IconFile } from "@/components/icons/ui-icons";
import type { StagedFile } from "@/components/support/chat-types";
import { cn } from "@/lib/cn";

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

/** Text box with paperclip, drag-and-drop and paste-to-attach. Enter sends, Shift+Enter adds a line. */
export function ChatComposer({
  staged,
  disabled,
  onSend,
  onFiles,
  onRemoveFile,
  initialText = "",
}: {
  initialText?: string | undefined;
  staged: readonly StagedFile[];
  disabled: boolean;
  onSend: (text: string) => void;
  onFiles: (files: File[]) => void;
  onRemoveFile: (key: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploading = staged.some((file) => !file.attachment && !file.error);
  const canSend = !disabled && !uploading && (text.trim().length > 0 || staged.some((file) => file.attachment));

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) {
      return;
    }
    onSend(text);
    setText("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      submit(event);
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
      onSubmit={submit}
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
