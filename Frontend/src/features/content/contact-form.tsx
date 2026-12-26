"use client";

import { useActionState } from "react";

import { contactAction, type ContactFormState } from "@/features/content/actions";

export function ContactForm() {
  const [state, action] = useActionState<ContactFormState, FormData>(contactAction, {});

  return (
    <form action={action} className="contact-form">
      <label className="auth-field">
        <span className="sr-only">Name</span>
        <input name="name" required minLength={2} placeholder="Name" defaultValue={state.values?.name ?? ""} className="auth-input" />
      </label>
      <label className="auth-field">
        <span className="sr-only">Email</span>
        <input name="email" type="email" required placeholder="Email" defaultValue={state.values?.email ?? ""} className="auth-input" />
      </label>
      <label className="auth-field">
        <span className="sr-only">Message</span>
        <textarea name="message" required minLength={10} rows={5} placeholder="How can we help?" defaultValue={state.values?.message ?? ""} className="auth-input contact-form-message" />
      </label>
      {state.error ? <p className="auth-form-error" role="alert">{state.error}</p> : null}
      <div role="status">
        {state.ok ? <p className="contact-form-ok">Thank you. We will reply within one business day.</p> : null}
      </div>
      <button type="submit" className="luxury-button-solid">
        Send message
      </button>
    </form>
  );
}
