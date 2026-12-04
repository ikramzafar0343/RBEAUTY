import { AsyncLocalStorage } from "node:async_hooks";

/** Per-request correlation data, readable from any code the request runs (logs, metrics). */
export type RequestScope = {
  readonly requestId: string;
};

const storage = new AsyncLocalStorage<RequestScope>();

export function runWithRequestScope<T>(scope: RequestScope, fn: () => T): T {
  return storage.run(scope, fn);
}

export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
