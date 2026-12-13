"use client";

import Link from "next/link";
import { useActionState } from "react";

import { type AuthFormState, forgotPasswordAction, resetPasswordAction } from "@/features/account/auth-actions";
import { AccountField, FormError, SubmitButton } from "@/features/account/auth-forms";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(forgotPasswordAction, {});
  if (state.done) {
    return (
      <div className="account-auth-card">
        <p className="account-success" role="status">
          If an account uses that email, a link to choose a new password is on its way. It expires in one hour.
        </p>
        {state.resetPath ? (
          <p className="account-auth-note">
            Development only, no mail server set up:{" "}
            <Link href={state.resetPath} className="account-link">
              open the reset link
            </Link>
          </p>
        ) : null}
        <Link href="/account/login" className="luxury-button-outline account-submit">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="account-auth-card account-form" noValidate>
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
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Send reset link</SubmitButton>
      <Link href="/account/login" className="account-link">
        Back to sign in
      </Link>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(resetPasswordAction, {});
  if (state.done) {
    return (
      <div className="account-auth-card">
        <p className="account-success" role="status">
          Your password is changed. Sign in with the new one.
        </p>
        <Link href="/account/login" className="luxury-button-solid account-submit">
          Sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="account-auth-card account-form" noValidate>
      <input type="hidden" name="token" value={token} />
      <AccountField label="New password (8 characters or more)" error={state.fields?.password}>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className="auth-input" />
      </AccountField>
      <AccountField label="Confirm new password" error={state.fields?.confirmPassword}>
        <input name="confirmPassword" type="password" autoComplete="new-password" required className="auth-input" />
      </AccountField>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Save new password</SubmitButton>
      {state.error ? (
        <Link href="/account/forgot-password" className="account-link">
          Request a new link
        </Link>
      ) : null}
    </form>
  );
}
