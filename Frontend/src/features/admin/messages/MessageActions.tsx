"use client";

import { CheckCheck, Eye, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import type { ContactMessage, ContactStatus } from "@/lib/api/contact";

import { setContactStatusAction } from "./actions";
import { DeleteMessageButton } from "./DeleteMessageButton";
import { contactMailtoHref } from "./mailto";

export function MessageActions({ message }: { message: ContactMessage }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const setStatus = (status: ContactStatus, label: string) => {
    startTransition(async () => {
      const result = await callAction(() => setContactStatusAction(message.id, status));
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      toast.success(label);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink
        href={contactMailtoHref(message)}
        variant="primary"
        size="sm"
        external
        aria-label={`Email ${message.name}`}
      >
        <Mail aria-hidden="true" />
        Email
      </ButtonLink>
      {message.status === "new" ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => setStatus("read", "Marked as read")}
        >
          <Eye aria-hidden="true" />
          Mark read
        </Button>
      ) : null}
      {message.status !== "replied" ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => setStatus("replied", "Marked as replied")}
        >
          <CheckCheck aria-hidden="true" />
          Mark replied
        </Button>
      ) : null}
      <DeleteMessageButton id={message.id} name={message.name} />
    </div>
  );
}
