"use client";

import { type ClipboardEvent, useEffect, useRef, useState } from "react";

import { Button } from "@/features/admin/ui/Button";
import { Dialog } from "@/features/admin/ui/Dialog";
import { cn } from "@/lib/cn";

const PASSCODE_LENGTH = 4;

function toDigits(value: string): string[] {
  const chars = value.replace(/\D/g, "").slice(0, PASSCODE_LENGTH).split("");
  return Array.from({ length: PASSCODE_LENGTH }, (_, index) => chars[index] ?? "");
}

export function PasscodeDialog({
  open,
  attempt,
  error,
  pending,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  /** Changes after each failed attempt so the digits reset for a fresh try. */
  attempt: number;
  error: string | undefined;
  pending: boolean;
  onSubmit: (passcode: string) => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
      title="Enter your passcode"
      description="Second step: type the 4-digit admin passcode to finish signing in."
    >
      {open ? <PasscodeForm key={attempt} error={error} pending={pending} onSubmit={onSubmit} /> : null}
    </Dialog>
  );
}

function PasscodeForm({
  error,
  pending,
  onSubmit,
}: {
  error: string | undefined;
  pending: boolean;
  onSubmit: (passcode: string) => void;
}) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const [digits, setDigits] = useState<string[]>(() => toDigits(""));
  const passcode = digits.join("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => inputs.current[0]?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function update(next: string[]) {
    setDigits(next);
    const value = next.join("");
    if (value.length === PASSCODE_LENGTH && !pending) {
      onSubmit(value);
    }
  }

  function handleChange(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    update(next);
    if (digit && index < PASSCODE_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, key: string) {
    if (key === "Backspace" && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      inputs.current[index - 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    update(toDigits(event.clipboardData.getData("text")));
    inputs.current[PASSCODE_LENGTH - 1]?.focus();
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (passcode.length === PASSCODE_LENGTH) {
          onSubmit(passcode);
        }
      }}
    >
      <div role="group" aria-label="4-digit passcode" className="flex justify-center gap-3">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              inputs.current[index] = node;
            }}
            type="password"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            pattern="[0-9]*"
            value={digit}
            disabled={pending}
            aria-label={`Passcode digit ${index + 1}`}
            aria-invalid={Boolean(error)}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event.key)}
            onPaste={handlePaste}
            className={cn(
              "size-14 rounded-[12px] border bg-(--a-surface) text-center text-[22px] font-semibold text-(--a-fg) transition-[border-color,box-shadow] focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none",
              error ? "border-(--a-danger)" : "border-(--a-border-strong)",
            )}
          />
        ))}
      </div>
      <p role="alert" aria-live="assertive" className="mt-3 min-h-5 text-center text-[13px] text-(--a-danger)">
        {error ?? ""}
      </p>
      <Button type="submit" variant="primary" size="lg" className="mt-3 w-full" disabled={pending || passcode.length < PASSCODE_LENGTH}>
        {pending ? "Verifying…" : "Verify and sign in"}
      </Button>
    </form>
  );
}
