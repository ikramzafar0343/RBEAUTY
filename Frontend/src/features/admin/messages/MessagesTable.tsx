"use client";

import { ChevronDown, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { formatAdminDateTime } from "@/features/admin/model/dates";
import { Badge } from "@/features/admin/ui/Badge";
import { ButtonLink } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { ContactMessage } from "@/lib/api/contact";
import { cn } from "@/lib/cn";

import { setContactStatusAction } from "./actions";
import { DeleteMessageButton } from "./DeleteMessageButton";
import { contactMailtoHref } from "./mailto";
import { MessageActions } from "./MessageActions";

const STATUS_TONE = {
  new: "info",
  read: "neutral",
  replied: "success",
} as const;

const STATUS_LABEL = {
  new: "New",
  read: "Read",
  replied: "Replied",
} as const;

function preview(message: string): string {
  const compact = message.replace(/\s+/g, " ").trim();
  return compact.length > 90 ? `${compact.slice(0, 87)}…` : compact;
}

function MessageRow({ message }: { message: ContactMessage }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && message.status === "new") {
      startTransition(async () => {
        const result = await callAction(() => setContactStatusAction(message.id, "read"));
        if (!result.ok) {
          notifyFailure(result);
          return;
        }
        router.refresh();
      });
    }
  };

  return (
    <>
      <Tr className={cn(message.status === "new" && "bg-[rgba(66,23,27,0.03)]")}>
        <Td>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            className="flex w-full min-w-0 items-start gap-2 text-left"
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-4 shrink-0 text-(--a-fg-3) transition-transform",
                open && "rotate-180",
              )}
            />
            <span className="min-w-0">
              <span className={cn("block font-medium", message.status === "new" && "font-semibold")}>
                {message.name}
              </span>
              <span className="mt-0.5 block truncate text-[12.5px] text-(--a-fg-3)">{message.email}</span>
            </span>
          </button>
        </Td>
        <Td className="hidden md:table-cell">
          <p className="max-w-[28rem] text-(--a-fg-2)">{preview(message.message)}</p>
        </Td>
        <Td>
          <Badge tone={STATUS_TONE[message.status]}>{STATUS_LABEL[message.status]}</Badge>
        </Td>
        <Td className="hidden whitespace-nowrap text-(--a-fg-2) sm:table-cell">
          {formatAdminDateTime(message.created_at)}
        </Td>
        <Td className="text-right">
          <div className="inline-flex items-center justify-end gap-1">
            <ButtonLink
              href={contactMailtoHref(message)}
              variant="ghost"
              size="icon"
              external
              aria-label={`Email ${message.name}`}
            >
              <Mail aria-hidden="true" />
            </ButtonLink>
            <DeleteMessageButton id={message.id} name={message.name} compact />
          </div>
        </Td>
      </Tr>
      {open ? (
        <tr className="border-b border-(--a-border) bg-(--a-muted-bg)/40">
          <td colSpan={5} className="px-5 py-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 flex-1">
                <p className="mb-2 text-[12px] font-semibold tracking-[0.06em] text-(--a-fg-3) uppercase">
                  Message
                </p>
                <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-(--a-fg)">{message.message}</p>
                <p className="mt-3 text-[12.5px] text-(--a-fg-3) sm:hidden">
                  Received {formatAdminDateTime(message.created_at)}
                </p>
              </div>
              <MessageActions message={message} />
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

export function MessagesTable({ messages }: { messages: ContactMessage[] }) {
  return (
    <Table label="Contact messages">
      <thead>
        <tr>
          <Th>From</Th>
          <Th className="hidden md:table-cell">Message</Th>
          <Th>Status</Th>
          <Th className="hidden sm:table-cell">Received</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </thead>
      <tbody>
        {messages.map((message) => (
          <MessageRow key={message.id} message={message} />
        ))}
      </tbody>
    </Table>
  );
}
