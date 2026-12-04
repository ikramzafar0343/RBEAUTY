/** Helpers for reading admin index-page query strings (`?page=2&status=…`). */

export type RawSearchParam = string | string[] | undefined;

export function firstParam(value: RawSearchParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** 1-based page number; anything malformed falls back to the first page. */
export function pageParam(value: RawSearchParam): number {
  const page = Number(firstParam(value));
  return Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
}
