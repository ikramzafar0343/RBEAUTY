export type RefundAttempt = { readonly amount: number; readonly key: string };

/**
 * Request key for the next refund try. While the last try has no known outcome (`previous`), the same
 * amount keeps its key, so the server treats the retry as the same refund and never pays twice.
 */
export function refundAttemptFor(previous: RefundAttempt | null, amount: number, newKey: () => string): RefundAttempt {
  return previous?.amount === amount ? previous : { amount, key: newKey() };
}
