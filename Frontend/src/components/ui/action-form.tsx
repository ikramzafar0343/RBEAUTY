"use client";

import type { ReactNode } from "react";

import { actionFailureMessage } from "@/lib/action-failure";
import { notifyToast } from "@/lib/bag-events";

/**
 * Form for a Server Action. A returned error, or a lost connection, is shown as a message instead of
 * replacing the whole page with the error screen.
 */
export function ActionForm({
  action,
  failure,
  onDone,
  children,
}: {
  action: (formData: FormData) => Promise<{ error?: string } | void>;
  /** Shown when the request itself failed. */
  failure: string;
  onDone?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <form
      action={async (formData) => {
        try {
          const result = await action(formData);
          if (result?.error) {
            notifyToast(result.error, "error");
          }
          onDone?.();
        } catch (error) {
          notifyToast(actionFailureMessage(error, failure), "error");
        }
      }}
    >
      {children}
    </form>
  );
}
