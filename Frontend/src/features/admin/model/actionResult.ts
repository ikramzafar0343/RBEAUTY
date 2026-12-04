/** Outcome kinds the admin UI reacts to differently (e.g. `conflict` offers a reload). */
export type ActionFailureKind = "validation" | "conflict" | "permission" | "notFound" | "rateLimited" | "unavailable";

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
