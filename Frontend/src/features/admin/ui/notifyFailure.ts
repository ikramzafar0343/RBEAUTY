import { toast } from "sonner";

import type { ActionFailure } from "@/features/admin/model/actionResult";

const SESSION_TOAST = "admin-session-expired";

/** Removes the "session has ended" toast once a request succeeds again. */
export function clearSessionExpired(): void {
  toast.dismiss(SESSION_TOAST);
}

/** One lasting toast (same id) however many requests notice the expired session. */
export function notifySessionExpired(message: string): void {
  toast.error(message, {
    id: SESSION_TOAST,
    duration: Number.POSITIVE_INFINITY,
    action: { label: "Sign in", onClick: () => window.open("/admin/login", "_blank", "noopener") },
  });
}

/** Error toast for a failed admin action; an expired session offers sign-in in a new tab. */
export function notifyFailure(failure: ActionFailure): void {
  if (failure.kind === "sessionExpired") {
    notifySessionExpired(failure.error);
    return;
  }
  toast.error(failure.error);
}
