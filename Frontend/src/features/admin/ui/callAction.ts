import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

import type { ActionFailure } from "@/features/admin/model/actionResult";

const NO_CONNECTION = "No connection. What you typed is still here, try again.";
const OUTDATED_PAGE = "This page is out of date. Copy unsaved text, then reload.";

/** For steps without typed text whose repeat could surprise (delete, publish, order status). */
export const CHECK_FIRST = "No answer from the server, so it is not known if this went through. Reload the page and check before trying again.";

/** For saving something new: a lost answer may hide a finished save, and a repeat would add it twice. */
export function checkListFirst(list: string): string {
  return `No answer from the server. What you typed is still here. Check ${list} first: it may already be saved.`;
}

function isUnanswered(result: unknown): boolean {
  return typeof result === "object" && result !== null && "kind" in result && result.kind === "unanswered";
}

/**
 * Runs a Server Action from an event handler. A lost connection or a restarting server rejects the
 * call; inside a transition that would replace the page, and everything typed, with the error page.
 * Here it becomes a normal failure. Next.js redirects still pass through. `unknownOutcome` is for
 * steps that must not be repeated blindly; it is also used when only the API behind did not answer.
 */
export async function callAction<Result>(
  work: () => Promise<Result>,
  unknownOutcome?: string | undefined,
): Promise<Result | ActionFailure> {
  try {
    const result = await work();
    return unknownOutcome && isUnanswered(result) ? { ok: false, kind: "unavailable", error: unknownOutcome } : result;
  } catch (error) {
    unstable_rethrow(error);
    return {
      ok: false,
      kind: "unavailable",
      error: unstable_isUnrecognizedActionError(error) ? OUTDATED_PAGE : (unknownOutcome ?? NO_CONNECTION),
    };
  }
}

/** Refunds and cancellations: without an answer, money may or may not have moved. */
export function moneyOutcomeUnknown(step: "refund" | "cancellation"): string {
  return `The outcome of this ${step} is not known yet. Reload the page and check the order before trying again.`;
}
