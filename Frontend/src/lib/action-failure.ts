import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

export const OUTDATED_PAGE_MESSAGE = "This page is out of date because the store was just updated. Refresh the page to continue.";

/** The store was redeployed since this page was loaded, so the request never ran. */
export function isOutdatedPage(error: unknown): boolean {
  return unstable_isUnrecognizedActionError(error);
}

/** Message for a Server Action call that threw in the browser. Redirects are passed on. */
export function actionFailureMessage(error: unknown, connectionLost: string): string {
  unstable_rethrow(error);
  return isOutdatedPage(error) ? OUTDATED_PAGE_MESSAGE : connectionLost;
}
