/**
 * Minimal Stripe REST client (no SDK): form-encoded requests, explicit deadlines, idempotency
 * keys on every write, and typed failures. Only the fields this store reads are typed.
 */
const STRIPE_API = "https://api.stripe.com/v1";
/**
 * Pinned so an account-level upgrade in the Stripe Dashboard cannot change request rules under a
 * running store. Read https://docs.stripe.com/changelog before raising it.
 */
const STRIPE_API_VERSION = "2026-09-30.endive";
const READ_TIMEOUT_MS = 5_000;
const WRITE_TIMEOUT_MS = 10_000;

/** Stripe answered with an error (bad key, declined, invalid request…). Nothing was created. */
export class StripeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly type: string,
    readonly code: string | undefined,
  ) {
    super(message);
    this.name = "StripeApiError";
  }
}

/** No answer (timeout, network). A write may or may not have happened: reconcile, never re-create. */
export class StripeUnknownOutcomeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeUnknownOutcomeError";
  }
}

export type StripePaymentIntent = {
  readonly id: string;
  readonly object: "payment_intent";
  readonly amount: number;
  readonly amount_received: number;
  readonly currency: string;
  readonly status:
    | "requires_payment_method"
    | "requires_confirmation"
    | "requires_action"
    | "processing"
    | "requires_capture"
    | "canceled"
    | "succeeded";
  readonly client_secret: string | null;
  readonly metadata: Record<string, string>;
  readonly last_payment_error?: { readonly message?: string } | null;
};

export type StripeRefund = {
  readonly id: string;
  readonly object: "refund";
  readonly amount: number;
  readonly status: "pending" | "requires_action" | "succeeded" | "failed" | "canceled";
  readonly payment_intent: string | null;
  readonly metadata: Record<string, string>;
  readonly failure_reason?: string | null;
};

export type StripeDispute = {
  readonly id: string;
  readonly amount: number;
  readonly status: string;
  readonly reason: string;
  readonly payment_intent: string | null;
};

export type StripeAccount = {
  readonly id: string;
  readonly charges_enabled: boolean;
  readonly country: string | null;
  readonly default_currency: string | null;
  readonly business_profile?: { readonly name?: string | null } | null;
  readonly settings?: { readonly dashboard?: { readonly display_name?: string | null } | null } | null;
};

export type StripeWebhookEndpoint = {
  readonly id: string;
  readonly secret?: string;
  readonly url: string;
};

type StripeList<T> = { readonly data: readonly T[]; readonly has_more: boolean };

type FormValue = string | number | boolean | readonly string[] | Readonly<Record<string, string>>;

/** Stripe's bracket notation: `metadata[key]=v`, `enabled_events[0]=x`. */
export function encodeStripeForm(params: Readonly<Record<string, FormValue>>): string {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => body.append(`${key}[${index}]`, String(item)));
    } else if (typeof value === "object" && value !== null) {
      for (const [inner, innerValue] of Object.entries(value as Record<string, string>)) {
        body.append(`${key}[${inner}]`, innerValue);
      }
    } else {
      body.append(key, String(value));
    }
  }
  return body.toString();
}

async function request<T>(
  secretKey: string,
  method: "GET" | "POST" | "DELETE",
  path: string,
  options: { form?: Readonly<Record<string, FormValue>>; idempotencyKey?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${secretKey}`, "Stripe-Version": STRIPE_API_VERSION };
  if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  let response: Response;
  try {
    response = await fetch(`${STRIPE_API}${path}`, {
      method,
      headers,
      ...(options.form ? { body: encodeStripeForm(options.form) } : {}),
      redirect: "error",
      signal: AbortSignal.timeout(method === "GET" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS),
    });
  } catch (error) {
    throw new StripeUnknownOutcomeError(`Stripe ${method} ${path} did not answer: ${error instanceof Error ? error.message : String(error)}`);
  }
  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new StripeUnknownOutcomeError(`Stripe ${method} ${path} returned a non-JSON ${response.status}`);
  }
  if (!response.ok) {
    const error = (json as { error?: { message?: string; type?: string; code?: string } }).error ?? {};
    if (response.status >= 500 || response.status === 429) {
      throw new StripeUnknownOutcomeError(`Stripe ${method} ${path} failed with ${response.status}: ${error.message ?? ""}`);
    }
    throw new StripeApiError(error.message ?? `Stripe error ${response.status}`, response.status, error.type ?? "api_error", error.code);
  }
  return json as T;
}

export const stripeApi = {
  retrieveAccount: (secretKey: string) => request<StripeAccount>(secretKey, "GET", "/account"),

  createPaymentIntent: (
    secretKey: string,
    input: { amountMinor: number; currency: string; orderId: string; orderNumber: string; email: string },
    idempotencyKey: string,
  ) =>
    request<StripePaymentIntent>(secretKey, "POST", "/payment_intents", {
      idempotencyKey,
      form: {
        amount: input.amountMinor,
        currency: input.currency.toLowerCase(),
        // Cards only. Stripe rejects the older `payment_method_types` with a 400 since 2026-09-30.
        allowed_payment_method_types: ["card"],
        receipt_email: input.email,
        description: `RBEAUTY order ${input.orderNumber}`,
        metadata: { order_id: input.orderId, order_number: input.orderNumber },
      },
    }),

  retrievePaymentIntent: (secretKey: string, id: string) =>
    request<StripePaymentIntent>(secretKey, "GET", `/payment_intents/${encodeURIComponent(id)}`),

  cancelPaymentIntent: (secretKey: string, id: string, idempotencyKey: string) =>
    request<StripePaymentIntent>(secretKey, "POST", `/payment_intents/${encodeURIComponent(id)}/cancel`, {
      idempotencyKey,
      form: { cancellation_reason: "abandoned" },
    }),

  createRefund: (
    secretKey: string,
    input: { paymentIntentId: string; amountMinor: number; refundId: string; orderNumber: string },
    idempotencyKey: string,
  ) =>
    request<StripeRefund>(secretKey, "POST", "/refunds", {
      idempotencyKey,
      form: {
        payment_intent: input.paymentIntentId,
        amount: input.amountMinor,
        metadata: { refund_id: input.refundId, order_number: input.orderNumber },
      },
    }),

  retrieveRefund: (secretKey: string, id: string) =>
    request<StripeRefund>(secretKey, "GET", `/refunds/${encodeURIComponent(id)}`),

  listRefunds: (secretKey: string, paymentIntentId: string) =>
    request<StripeList<StripeRefund>>(secretKey, "GET", `/refunds?${encodeStripeForm({ payment_intent: paymentIntentId, limit: 100 })}`),

  listWebhookEndpoints: (secretKey: string) =>
    request<StripeList<StripeWebhookEndpoint>>(secretKey, "GET", "/webhook_endpoints?limit=100"),

  createWebhookEndpoint: (secretKey: string, url: string, events: readonly string[], idempotencyKey: string) =>
    request<StripeWebhookEndpoint>(secretKey, "POST", "/webhook_endpoints", {
      idempotencyKey,
      form: { url, enabled_events: events, description: "RBEAUTY store" },
    }),

  deleteWebhookEndpoint: (secretKey: string, id: string) =>
    request<{ id: string; deleted: boolean }>(secretKey, "DELETE", `/webhook_endpoints/${encodeURIComponent(id)}`),
};

/** Events the store listens to (also used when admin sets the webhook up in one click). */
export const STRIPE_WEBHOOK_EVENTS = [
  "payment_intent.succeeded",
  "payment_intent.processing",
  "payment_intent.payment_failed",
  "payment_intent.canceled",
  "payment_intent.requires_action",
  "refund.created",
  "refund.updated",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.closed",
] as const;
