"use client";

import Link from "next/link";
import { type ReactNode, useActionState, useState } from "react";

import { type AuthFormState, signInAction, signUpAction } from "@/features/account/auth-actions";

export function AccountField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="account-field">
      <span className="account-field-label">{label}</span>
      {children}
      {error ? <span className="account-field-error" role="alert">{error}</span> : null}
    </label>
  );
}

export function FormError({ message }: { message?: string | undefined }) {
  return message ? (
    <p role="alert" className="account-form-error">
      {message}
    </p>
  ) : null;
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="luxury-button-solid account-submit" disabled={pending} aria-busy={pending}>
      {pending ? "Please wait…" : children}
    </button>
  );
}

function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signInAction, {});
  return (
    <form action={action} className="account-form" noValidate>
      <input type="hidden" name="next" value={next} />
      <AccountField label="Email" error={state.fields?.email}>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          className="auth-input"
        />
      </AccountField>
      <AccountField label="Password" error={state.fields?.password}>
        <input name="password" type="password" autoComplete="current-password" required className="auth-input" />
      </AccountField>
      <div className="account-form-row">
        <Link href="/account/forgot-password" className="account-link">
          Forgot your password?
        </Link>
      </div>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Sign in</SubmitButton>
    </form>
  );
}

function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUpAction, {});
  return (
    <form action={action} className="account-form" noValidate>
      <input type="hidden" name="next" value={next} />
      <AccountField label="Full name" error={state.fields?.name}>
        <input name="name" autoComplete="name" required defaultValue={state.values?.name ?? ""} className="auth-input" />
      </AccountField>
      <AccountField label="Email" error={state.fields?.email}>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          className="auth-input"
        />
      </AccountField>
      <AccountField label="Password (8 characters or more)" error={state.fields?.password}>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className="auth-input" />
      </AccountField>
      <AccountField label="Confirm password" error={state.fields?.confirmPassword}>
        <input name="confirmPassword" type="password" autoComplete="new-password" required className="auth-input" />
      </AccountField>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Create account</SubmitButton>
    </form>
  );
}

export function AuthPanel({ next, initialMode }: { next: string; initialMode: "signin" | "register" }) {
  const [mode, setMode] = useState(initialMode);
  return (
    <div className="account-auth-card">
      <div className="account-auth-tabs" role="tablist" aria-label="Sign in or create an account">
        <button
          type="button"
          role="tab"
          id="auth-tab-signin"
          aria-controls="auth-panel"
          aria-selected={mode === "signin"}
          className="account-auth-tab"
          onClick={() => setMode("signin")}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          id="auth-tab-register"
          aria-controls="auth-panel"
          aria-selected={mode === "register"}
          className="account-auth-tab"
          onClick={() => setMode("register")}
        >
          Create account
        </button>
      </div>
      <div role="tabpanel" id="auth-panel" aria-labelledby={`auth-tab-${mode}`}>{mode === "signin" ? <SignInForm next={next} /> : <SignUpForm next={next} />}</div>
      <p className="account-auth-note">
        {mode === "signin"
          ? "New here? Create an account to track orders and keep your bag on every device."
          : "Already have an account? Use the Sign in tab."}
      </p>
    </div>
  );
}
