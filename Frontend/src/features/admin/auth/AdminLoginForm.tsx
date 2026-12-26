"use client";

import { Eye, EyeOff, Lock } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";

import type { ActionFailure } from "@/features/admin/model/actionResult";
import { Button } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { Field, Input } from "@/features/admin/ui/Field";

import { adminLoginAction, adminVerifyAction } from "./actions";
import { PasscodeDialog } from "./PasscodeDialog";

type Challenge = { id: string; attempt: number; error: string | undefined };

/** `next` is the admin page to open after signing in. */
export function AdminLoginForm({ next }: { next: string }) {
  const [loginError, setLoginError] = useState<string | undefined>();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loginPending, startLogin] = useTransition();
  const [verifyPending, startVerify] = useTransition();

  /** `onSubmit`, not a form action: React empties the fields after an action, also when it failed. */
  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setLoginError(undefined);
    startLogin(async () => {
      const result = await callAction(() => adminLoginAction(formData));
      if (result.ok) {
        setChallenge({ id: result.challengeId, attempt: 0, error: undefined });
      } else {
        setLoginError(result.error);
      }
    });
  }

  function handleVerify(passcode: string) {
    if (!challenge) {
      return;
    }
    const formData = new FormData();
    formData.set("challengeId", challenge.id);
    formData.set("otp", passcode);
    formData.set("next", next);
    startVerify(async () => {
      // A successful verify redirects into the admin, so only failures come back here.
      const result: Awaited<ReturnType<typeof adminVerifyAction>> | ActionFailure | undefined = await callAction(
        () => adminVerifyAction(formData),
        "No connection. Try again.",
      );
      if (!result) {
        return;
      }
      if ("restart" in result && result.restart) {
        setChallenge(null);
        setLoginError(result.error);
        return;
      }
      setChallenge((current) =>
        current ? { ...current, attempt: current.attempt + 1, error: result.error } : current,
      );
    });
  }

  return (
    <>
      <form onSubmit={handleLogin} method="post" className="flex flex-col gap-4" noValidate>
        <Field label="Email" htmlFor="admin-email">
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            disabled={loginPending}
            className="h-11"
            aria-invalid={Boolean(loginError)}
          />
        </Field>
        <Field label="Password" htmlFor="admin-password">
          <div className="relative">
            <Input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={loginPending}
              className="h-11 pr-11"
              aria-invalid={Boolean(loginError)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-[7px] text-(--a-fg-3) hover:bg-(--a-hover) hover:text-(--a-fg)"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <p role="alert" aria-live="polite" className="min-h-5 text-[13px] text-(--a-danger)">
          {loginError ?? ""}
        </p>
        <Button type="submit" variant="primary" size="lg" disabled={loginPending} aria-busy={loginPending || undefined}>
          <Lock aria-hidden="true" />
          {loginPending ? "Checking…" : "Continue"}
        </Button>
        <p className="text-center text-[12.5px] text-(--a-fg-3)">
          Forgotten your admin password? Ask the store owner to reset it.
        </p>
      </form>
      <PasscodeDialog
        open={challenge !== null}
        attempt={challenge?.attempt ?? 0}
        error={challenge?.error}
        pending={verifyPending}
        onSubmit={handleVerify}
        onCancel={() => setChallenge(null)}
      />
    </>
  );
}
