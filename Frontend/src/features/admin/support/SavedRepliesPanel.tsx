"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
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
      const result = await addSavedReplyAction({ title, body });
      if (!result.ok) {
        toast.error(result.error);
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
                <Button
                  size="sm"
                  variant="dangerGhost"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await deleteSavedReplyAction(reply.id);
                      if (!result.ok) {
                        toast.error(result.error);
                      }
                    })
                  }
                >
                  Delete
                </Button>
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
