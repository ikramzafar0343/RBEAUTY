"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import type { SavedReply } from "@/lib/api/support-config";

import { addSavedReplyAction, deleteSavedReplyAction } from "./actions";

/** Reusable replies for the live-chat reply box. */
export function SavedRepliesPanel({ replies }: { replies: SavedReply[] }) {
  const id = useId();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => addSavedReplyAction({ title, body }), checkListFirst("the saved replies"));
      if (!result.ok) {
        notifyFailure(result);
        return;
      }
      setTitle("");
      setBody("");
      toast.success("Saved reply added");
    });
  };

  return (
    <Card>
      <CardHeader title="Saved replies" description="Pick these from the reply box in Live chat." />
      <CardBody className="flex flex-col gap-4">
        {replies.length > 0 ? (
          <ul className="flex flex-col divide-y divide-(--a-border) rounded-[10px] border border-(--a-border)">
            {replies.map((reply) => (
              <li key={reply.id} className="flex items-start gap-3 px-3 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{reply.title}</p>
                  <p className="line-clamp-2 text-(--a-fg-2)">{reply.body}</p>
                </div>
                <ConfirmButton
                  action={() => deleteSavedReplyAction(reply.id)}
                  title={`Delete “${reply.title}”?`}
                  description="The saved reply disappears from the reply box for everyone on your team."
                  confirmLabel="Delete saved reply"
                  success="Saved reply deleted"
                  disabled={pending}
                  aria-label={`Delete saved reply ${reply.title}`}
                >
                  Delete
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}
        <form className="flex flex-col gap-3" onSubmit={add}>
          <Field label="Title" htmlFor={`${id}-t`}>
            <Input id={`${id}-t`} required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label="Reply" htmlFor={`${id}-b`}>
            <Textarea id={`${id}-b`} required maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
          <div>
            <Button type="submit" disabled={pending}>
              Add saved reply
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
