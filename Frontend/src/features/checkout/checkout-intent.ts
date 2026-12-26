/** Shown when an order was sent but no answer came back. */
export const UNCERTAIN_ORDER_MESSAGE =
  "We lost the connection, so your order may already have gone through. Your details are still here. Press the button again without changing them: it is safe and you will only get one order.";

/** Shown while that order is still open, e.g. after a reload. */
export const UNCONFIRMED_ORDER_NOTE =
  "We still don't know whether the order you sent went through. Send it again with the same details: it is safe and you will only get one order.";

const STORAGE_KEY = "rbeauty:checkout-intent";
const MAX_AGE_MS = 60 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** `uncertain`: an order was sent with this key and its outcome is not known. */
type Intent = { key: string; createdAt: number; uncertain: boolean };

const pageMemory = new Map<string, string>();
const pageStore: Store = {
  getItem: (name) => pageMemory.get(name) ?? null,
  setItem: (name, value) => void pageMemory.set(name, value),
  removeItem: (name) => void pageMemory.delete(name),
};

let chosenStore: Store | null = null;

/**
 * Shared by all tabs; when the browser blocks storage the intent lives as long as the page. Tested once
 * per page: every write wakes the other tabs, so a test on each read would keep two of them busy forever.
 */
function browserStore(): Store {
  if (!chosenStore) {
    try {
      window.localStorage.setItem(`${STORAGE_KEY}:probe`, "1");
      window.localStorage.removeItem(`${STORAGE_KEY}:probe`);
      chosenStore = window.localStorage;
    } catch {
      chosenStore = pageStore;
    }
  }
  return chosenStore;
}

function readIntent(store: Store, now: number): Intent | null {
  let value: unknown;
  try {
    value = JSON.parse(store.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
  const { key, createdAt, uncertain } = (value ?? {}) as Partial<Intent>;
  const usable = typeof key === "string" && typeof createdAt === "number" && now - createdAt < MAX_AGE_MS;
  return usable ? { key, createdAt, uncertain: uncertain === true } : null;
}

/** The browser can bring back the form of a finished order with its old key: never order with that key again. */
let closedKey: string | null = null;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function subscribeIntent(listener: () => void): () => void {
  // `key` is null when another tab cleared everything.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function isOrderUnconfirmed(store: Store = browserStore(), now = Date.now()): boolean {
  return readIntent(store, now)?.uncertain ?? false;
}

/**
 * Key to send the order with, and `settle` for an answer that says this attempt created nothing. The key of
 * an earlier attempt is reused, also in another tab or after a reload, so that order is returned instead of
 * a second one being created. From here on the outcome is unknown until something says otherwise.
 */
export function openIntent(
  freshKey: string,
  store: Store = browserStore(),
  now = Date.now(),
): { key: string; settle: () => void } {
  const newKey = freshKey === closedKey ? crypto.randomUUID() : freshKey;
  const before = readIntent(store, now) ?? { key: newKey, createdAt: now, uncertain: false };
  const save = (uncertain: boolean) => {
    store.setItem(STORAGE_KEY, JSON.stringify({ ...before, uncertain }));
    notify();
  };
  save(true);
  // An earlier attempt that never got its answer stays open: this refusal says nothing about it.
  return { key: before.key, settle: () => save(before.uncertain) };
}

/** The order with this key exists and the shopper knows: the next order needs a new key. */
export function closeIntent(store: Store = browserStore(), now = Date.now()): void {
  closedKey = readIntent(store, now)?.key ?? closedKey;
  store.removeItem(STORAGE_KEY);
  notify();
}
