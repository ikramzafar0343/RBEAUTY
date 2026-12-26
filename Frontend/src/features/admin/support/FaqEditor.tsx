"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { Switch } from "@/features/admin/ui/Switch";
import type { FaqEntry } from "@/lib/api/support-config";

import { deleteFaqAction, saveFaqAction } from "./actions";

type Draft = { id?: string; question: string; phrasings: string; answer: string; active: boolean; sortOrder: number };
const EMPTY: Draft = { question: "", phrasings: "", answer: "", active: true, sortOrder: 0 };

/** Answers the assistant can give, plus the questions it could not match (to turn into new answers). */
export function FaqEditor({ entries, unmatched }: { entries: FaqEntry[]; unmatched: { question: string; createdAt: string }[] }) {
  const id = useId();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [pending, startTransition] = useTransition();

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => saveFaqAction({
        ...(draft.id ? { id: draft.id } : {}),
        question: draft.question,
        phrasings: draft.phrasings
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length >= 2),
        answer: draft.answer,
        active: draft.active,
        sortOrder: draft.sortOrder,
      }), draft.id ? undefined : checkListFirst("the list of answers"));
      if (!result.ok) {
        setErrors(result.fields ?? {});
        notifyFailure(result);
        return;
      }
      setErrors({});
      setDraft(EMPTY);
      toast.success("Answer saved");
    });
  };

  return (
    <Card>
      <CardHeader title="Assistant answers" description="Write each answer once; add the ways customers might ask it, one per line." />
      <CardBody className="flex flex-col gap-5">
        {entries.length > 0 ? (
          <ul className="flex flex-col divide-y divide-(--a-border) rounded-[10px] border border-(--a-border)">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 px-3 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {entry.question} {entry.active ? null : <span className="font-normal text-(--a-fg-3)">(off)</span>}
                  </p>
                  <p className="line-clamp-2 text-(--a-fg-2)">{entry.answer}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      id: entry.id,
                      question: entry.question,
                      phrasings: entry.phrasings.join("\n"),
                      answer: entry.answer,
                      active: entry.active,
                      sortOrder: entry.sort_order,
                    })
                  }
                >
                  Edit
                </Button>
                <ConfirmButton
                  action={() => deleteFaqAction(entry.id)}
                  title="Delete this answer?"
                  description={`The assistant can no longer answer “${entry.question}”. To pause it instead, edit it and switch it off.`}
                  confirmLabel="Delete answer"
                  success="Answer deleted"
                  disabled={pending}
                  aria-label={`Delete answer to ${entry.question}`}
                >
                  Delete
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-(--a-fg-3)">No answers yet.</p>
        )}

        <form className="flex flex-col gap-3" onSubmit={save}>
          <p className="text-[13.5px] font-medium">{draft.id ? "Edit answer" : "Add an answer"}</p>
          <Field label="Question" htmlFor={`${id}-q`} error={errors.question}>
            <Input id={`${id}-q`} required maxLength={300} value={draft.question} onChange={(event) => setDraft((current) => ({ ...current, question: event.target.value }))} />
          </Field>
          <Field label="Other ways to ask" htmlFor={`${id}-p`} optional hint="One per line, e.g. “do you ship to Texas”.">
            <Textarea id={`${id}-p`} className="min-h-16" value={draft.phrasings} onChange={(event) => setDraft((current) => ({ ...current, phrasings: event.target.value }))} />
          </Field>
          <Field label="Answer" htmlFor={`${id}-a`} error={errors.answer}>
            <Textarea id={`${id}-a`} required maxLength={2000} value={draft.answer} onChange={(event) => setDraft((current) => ({ ...current, answer: event.target.value }))} />
          </Field>
          <Switch id={`${id}-on`} checked={draft.active} onCheckedChange={(active) => setDraft((current) => ({ ...current, active }))} label="Assistant may use this answer" />
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={pending}>
              {draft.id ? "Save answer" : "Add answer"}
            </Button>
            {draft.id ? (
              <Button type="button" variant="ghost" onClick={() => setDraft(EMPTY)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>

        {unmatched.length > 0 ? (
          <div>
            <p className="mb-2 text-[13.5px] font-medium">Questions the assistant couldn&rsquo;t answer</p>
            <ul className="flex flex-col gap-1 text-[13px]">
              {unmatched.slice(0, 30).map((item) => (
                <li key={`${item.createdAt}-${item.question}`} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-(--a-fg-2)">{item.question}</span>
                  <Button size="sm" variant="link" onClick={() => setDraft({ ...EMPTY, question: item.question })}>
                    Answer this
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
