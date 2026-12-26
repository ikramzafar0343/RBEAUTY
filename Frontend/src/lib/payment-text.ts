/** Shopper-facing wording that follows the payment methods enabled in admin settings. */
export type PaymentOptions = { cardEnabled: boolean; codEnabled: boolean };

/** Short label for tiles and trust rows. */
export function paymentLabel({ cardEnabled, codEnabled }: PaymentOptions): string {
  if (cardEnabled && codEnabled) {
    return "Card or cash on delivery";
  }
  if (cardEnabled) {
    return "Secure card payment";
  }
  return codEnabled ? "Cash on delivery" : "Payment options at checkout";
}

/** Full sentence for bag and policy text. */
export function paymentSentence({ cardEnabled, codEnabled }: PaymentOptions): string {
  if (cardEnabled && codEnabled) {
    return "Pay by card at checkout, or in cash when your order is delivered.";
  }
  if (cardEnabled) {
    return "Pay by card at checkout.";
  }
  return codEnabled ? "Pay in cash when your order is delivered." : "Payment options are shown at checkout.";
}
