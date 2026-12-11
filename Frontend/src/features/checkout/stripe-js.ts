/**
 * Loads Stripe.js from js.stripe.com once (Stripe requires the hosted script for PCI scope; it is
 * never bundled). Allowed by the CSP via 'strict-dynamic' from our nonce'd bundle.
 */
export type StripeElement = { mount: (target: HTMLElement) => void; destroy: () => void };
export type StripeElements = {
  create: (type: "payment", options: Record<string, unknown>) => StripeElement;
  submit: () => Promise<{ error?: { message?: string } }>;
};
export type StripeInstance = {
  elements: (options: {
    clientSecret: string;
    appearance?: Record<string, unknown>;
    fonts?: ReadonlyArray<{ cssSrc: string }>;
  }) => StripeElements;
  confirmPayment: (options: {
    elements: StripeElements;
    confirmParams: { return_url: string };
    redirect: "if_required";
  }) => Promise<{ error?: { message?: string; type?: string }; paymentIntent?: { status: string } }>;
};

type StripeFactory = (publishableKey: string) => StripeInstance;

const STRIPE_JS = "https://js.stripe.com/v3/";
let loading: Promise<StripeFactory> | null = null;

export function loadStripe(publishableKey: string): Promise<StripeInstance> {
  loading ??= new Promise<StripeFactory>((resolve, reject) => {
    const existing = (window as unknown as { Stripe?: StripeFactory }).Stripe;
    if (existing) {
      resolve(existing);
      return;
    }
    const script = document.createElement("script");
    script.src = STRIPE_JS;
    script.async = true;
    script.onload = () => {
      const factory = (window as unknown as { Stripe?: StripeFactory }).Stripe;
      if (factory) {
        resolve(factory);
      } else {
        reject(new Error("Stripe.js loaded without Stripe()"));
      }
    };
    script.onerror = () => {
      loading = null;
      reject(new Error("Could not load Stripe.js"));
    };
    document.head.appendChild(script);
  });
  return loading.then((factory) => factory(publishableKey));
}
