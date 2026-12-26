"use client";

import { useActionState } from "react";

import { type NewsletterFormState, subscribeNewsletterAction } from "@/features/newsletter/actions";

export function NewsletterForm() {
  const [state, action] = useActionState<NewsletterFormState, FormData>(subscribeNewsletterAction, {});

  return (
    <form action={action} className="footer-newsletter-form flex flex-col" noValidate>
      <label className="sr-only" htmlFor="newsletter-email">
        Email
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        placeholder="Email address"
        defaultValue={state.email ?? ""}
        className="footer-newsletter-input"
      />
      <button type="submit" className="footer-newsletter-btn">
        Subscribe
      </button>
      {state.error ? (
        <p role="alert" className="footer-newsletter-message">
          {state.error}
        </p>
      ) : null}
      {state.ok ? <p role="status" className="footer-newsletter-message">You are subscribed. Thank you!</p> : null}
    </form>
  );
}
