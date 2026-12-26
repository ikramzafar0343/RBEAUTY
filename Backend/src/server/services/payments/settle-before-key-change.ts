import type { PoolClient } from "pg";

import { AppError } from "@/lib/app-error";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { withProviderAnswer } from "@/server/payments/provider-answer";
import { stripeApi, StripeApiError } from "@/server/payments/stripe-client";
import { reconcileAttempt } from "@/server/services/payments/card-payment.service";
import { isMissingAtStripe } from "@/server/services/payments/close-missing-payment";
import { resolvePendingRefund } from "@/server/services/payments/refund.service";
import { ERROR_CODES } from "@/types/api";

/** Rows and time spent per save, so it answers in time. Whatever is left refuses the change; saving again goes on. */
const MAX_ROWS = 10;
const BUDGET_MS = 12_000;

/** Payments and refunds the old key can't settle either; they do not hold back the new key. */
type Unreachable = readonly string[];

function isKeyRejected(error: unknown): boolean {
  return error instanceof StripeApiError && (error.status === 401 || error.status === 403);
}

type Counts = { readonly attempts: number; readonly refunds: number };

function describe({ attempts, refunds }: Counts): string {
  return [
    ...(attempts > 0 ? [`${attempts} card payment${attempts === 1 ? "" : "s"}`] : []),
    ...(refunds > 0 ? [`${refunds} refund${refunds === 1 ? "" : "s"}`] : []),
  ].join(" and ");
}

function openPaymentsError(open: Counts): AppError {
  return AppError.conflict(
    `Still open with the current key: ${describe(open)}. The secret key was not changed. Switch card payments off, wait until these are finished (unpaid checkouts end after 30 minutes), then save the new key.`,
  );
}

function confirmationNeeded(open: Counts): AppError {
  const message = `Stripe does not accept the saved key any more, but these still depend on it: ${describe(open)}. With a new key for the same Stripe account they continue. With another account, their orders are cancelled when the time to pay runs out, and you must check payments and refunds in the old account yourself.`;
  return new AppError(message, 409, ERROR_CODES.CONFLICT, [{ field: "confirmOpenPayments", message }]);
}

/**
 * Settles open card payments and refunds with the old key before it is replaced, because a key of
 * another account can't reach them. Expired unpaid payments are cancelled at Stripe. Refuses while
 * anything is still open; only when Stripe rejects the old key may the admin confirm and go on.
 * `null` = confirmed, nothing more to verify.
 */
export async function settleBeforeKeyChange(oldKey: string | null, confirmed: boolean): Promise<Unreachable | null> {
  const { attempts, refunds } = await paymentRepository.listUnsettled(MAX_ROWS);
  if (attempts.length + refunds.length === 0) {
    return [];
  }
  const rejected = async (): Promise<null> => {
    if (!confirmed) {
      throw confirmationNeeded(await paymentRepository.countUnsettled([]));
    }
    return null;
  };
  if (!oldKey) {
    return await rejected();
  }
  const unreachable: string[] = [];
  const deadline = Date.now() + BUDGET_MS;
  const settle = async (id: string, work: () => Promise<unknown>): Promise<void> => {
    if (Date.now() >= deadline) {
      return;
    }
    try {
      await work();
    } catch (error) {
      if (!isMissingAtStripe(error)) {
        throw error;
      }
      unreachable.push(id);
    }
  };
  try {
    await withKeyChecked(async () => {
      if (attempts.some((attempt) => !attempt.provider_intent_id)) {
        // Nothing to look up yet, so ask Stripe whether it still accepts the key at all.
        await stripeApi.retrieveAccount(oldKey);
      }
      for (const attempt of attempts) {
        await settle(attempt.id, () => reconcileAttempt(attempt, oldKey));
      }
      for (const refund of refunds) {
        await settle(refund.id, () => resolvePendingRefund(refund, oldKey, true));
      }
    });
  } catch (error) {
    if (isKeyRejected(error)) {
      return await rejected();
    }
    throw error;
  }
  return unreachable;
}

/** Explains Stripe problems to the admin, but lets a rejected key through to the caller. */
async function withKeyChecked(work: () => Promise<void>): Promise<void> {
  let rejection: unknown = null;
  await withProviderAnswer(async () => {
    try {
      await work();
    } catch (error) {
      if (!isKeyRejected(error)) {
        throw error;
      }
      rejection = error;
    }
  });
  if (rejection) {
    throw rejection;
  }
}

/** Runs with the new key's transaction: nothing may have been left or started since the settling. */
export async function assertNothingUnsettled(unreachable: Unreachable, client: PoolClient): Promise<void> {
  const open = await paymentRepository.countUnsettled(unreachable, client);
  if (open.attempts + open.refunds > 0) {
    throw openPaymentsError(open);
  }
}
