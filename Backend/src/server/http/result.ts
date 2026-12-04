/**
 * Lets a handler choose its HTTP status instead of the route default (rules §7: 201 only
 * for a committed creation, 202 only for durable acceptance).
 */
export class HttpResult<T> {
  constructor(
    readonly status: 200 | 201 | 202,
    readonly data: T,
    readonly headers: Readonly<Record<string, string>> = {},
  ) {}
}

export function created<T>(data: T, headers?: Record<string, string>): HttpResult<T> {
  return new HttpResult(201, data, headers);
}

export function accepted<T>(data: T, headers?: Record<string, string>): HttpResult<T> {
  return new HttpResult(202, data, headers);
}
