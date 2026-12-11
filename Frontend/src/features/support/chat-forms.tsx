"use client";

import { type FormEvent, useId, useState } from "react";

/** Asked once a person is involved, so the team can follow up by email if the visitor leaves. */
export function ContactCard({ onSave }: { onSave: (input: { name: string; email: string; phone: string }) => Promise<boolean> }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    await onSave({
      name: String(form.get("name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
    });
    setBusy(false);
  };
  return (
    <form className="support-chat-card" onSubmit={submit}>
      <p className="support-chat-card-title">Where can we reach you if you leave?</p>
      <label htmlFor={`${id}-name`}>Name</label>
      <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" />
      <label htmlFor={`${id}-email`}>Email</label>
      <input id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" />
      <label htmlFor={`${id}-phone`}>Phone (optional)</label>
      <input id={`${id}-phone`} name="phone" type="tel" maxLength={32} autoComplete="tel" />
      <button type="submit" className="support-chat-primary" disabled={busy}>
        {busy ? "Saving…" : "Save my details"}
      </button>
    </form>
  );
}

export function RatingCard({ onRate }: { onRate: (rating: "good" | "bad", comment: string) => Promise<boolean> }) {
  const [choice, setChoice] = useState<"good" | "bad" | null>(null);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  if (done) {
    return <p className="support-chat-system">Thanks for the feedback.</p>;
  }
  return (
    <div className="support-chat-card">
      <p className="support-chat-card-title">How was this chat?</p>
      <div className="support-chat-quick" role="group" aria-label="Rate this chat">
        <button type="button" aria-pressed={choice === "good"} onClick={() => setChoice("good")}>
          Helpful
        </button>
        <button type="button" aria-pressed={choice === "bad"} onClick={() => setChoice("bad")}>
          Not helpful
        </button>
      </div>
      {choice ? (
        <>
          <label htmlFor="support-rating-comment">Anything we could do better? (optional)</label>
          <textarea id="support-rating-comment" rows={2} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
          <button
            type="button"
            className="support-chat-primary"
            onClick={async () => {
              if (await onRate(choice, comment.trim())) {
                setDone(true);
              }
            }}
          >
            Send rating
          </button>
        </>
      ) : null}
    </div>
  );
}
