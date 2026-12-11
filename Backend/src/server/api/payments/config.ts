import type { RouteDefinition } from "@/server/http/load-routes";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";

/** Which payment methods checkout offers, and the Stripe publishable key when cards are on. */
export const definition: RouteDefinition = {
  method: "GET",
  path: "/payments/config",
};

export async function handler() {
  return paymentSettingsService.publicConfig();
}
