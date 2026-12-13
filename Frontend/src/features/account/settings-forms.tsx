"use client";

import { useActionState } from "react";

import { type AccountFormState, changePasswordAction, updateProfileAction } from "@/features/account/account-actions";
import { AccountField, FormError, SubmitButton } from "@/features/account/auth-forms";

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(updateProfileAction, {});
  return (
    <form action={action} className="account-form" noValidate>
      <AccountField label="Full name" error={state.fields?.name}>
        <input name="name" autoComplete="name" defaultValue={name} required className="auth-input" />
      </AccountField>
      <AccountField label="Email" error={state.fields?.email}>
        <input name="email" type="email" autoComplete="email" defaultValue={email} required className="auth-input" />
      </AccountField>
      <FormError message={state.error} />
      {state.ok ? (
        <p className="account-success" role="status">
          Your details are saved.
        </p>
      ) : null}
      <SubmitButton pending={pending}>Save details</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(changePasswordAction, {});
  return (
    <form key={state.ok ? "saved" : "editing"} action={action} className="account-form" noValidate>
      <AccountField label="Current password" error={state.fields?.currentPassword}>
        <input name="currentPassword" type="password" autoComplete="current-password" required className="auth-input" />
      </AccountField>
      <AccountField label="New password (8 characters or more)" error={state.fields?.password}>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className="auth-input" />
      </AccountField>
      <AccountField label="Confirm new password" error={state.fields?.confirmPassword}>
        <input name="confirmPassword" type="password" autoComplete="new-password" required className="auth-input" />
      </AccountField>
      <FormError message={state.error} />
      {state.ok ? (
        <p className="account-success" role="status">
          Password changed. Other devices have been signed out.
        </p>
      ) : null}
      <SubmitButton pending={pending}>Change password</SubmitButton>
    </form>
  );
}
