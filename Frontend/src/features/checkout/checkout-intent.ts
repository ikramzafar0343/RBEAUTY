/** Shown when an order was sent but no answer came back. */
export const UNCERTAIN_ORDER_MESSAGE =
  "We lost the connection, so your order may already have gone through. Your details are still here. Press the button again without changing them: it is safe and you will only get one order.";

const STORAGE_KEY = "rbeauty:checkout-intent";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** null when the browser blocks storage; the key then lives only as long as the page. */
function tabStorage(): Store | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Remembers the idempotency key of an order whose outcome is unknown, for this tab. Sending the order
 * again, even after a page reload, then returns the first order instead of creating a second one.
 */
export function openIntent(freshKey: string, store: Store | null = tabStorage()): string {
  const key = store?.getItem(STORAGE_KEY) ?? freshKey;
  store?.setItem(STORAGE_KEY, key);
  return key;
}

/** The outcome is known (order placed, or refused with nothing saved). */
export function closeIntent(store: Store | null = tabStorage()): void {
  store?.removeItem(STORAGE_KEY);
}
