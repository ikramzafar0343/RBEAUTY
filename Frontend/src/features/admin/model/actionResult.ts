/** Outcome kinds the admin UI reacts to differently (e.g. `conflict` offers a reload). */
export type ActionFailureKind =
  | "validation"
  | "conflict"
  | "permission"
  | "sessionExpired"
  | "notFound"
  | "rateLimited"
  | "unavailable";

export const SESSION_EXPIRED_MESSAGE =
  "Your session has ended. Sign in again in a new tab, then save here once more. What you typed is still on this page.";

export type ActionFailure = {
  readonly ok: false;
  readonly error: string;
  readonly kind?: ActionFailureKind | undefined;
  /** Field-level messages keyed by the API field name. */
  readonly fields?: Readonly<Record<string, string>> | undefined;
};

export type ActionSuccess<T> = { readonly ok: true; readonly data: T };

export type ActionResult<T = null> = ActionSuccess<T> | ActionFailure;

export function actionOk<T>(data: T): ActionSuccess<T> {
  return { ok: true, data };
}
