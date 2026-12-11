import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { formatMoney } from "@/constants/storefront";
import { CardPaymentForm } from "@/features/checkout/card-payment-form";
import { orderNumberSchema } from "@/lib/api/path";
import { paymentService } from "@/lib/api/payments";
import { AppError } from "@/lib/app-error";
import { readOrderReceipt } from "@/lib/order-receipt-cookie";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Pay by card",
  description: "Complete your card payment.",
  path: "/checkout/pay",
  index: false,
});

/** Card step of checkout. Only the browser holding this order's receipt cookie can open it. */
export default async function CardPaymentPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const parsed = orderNumberSchema.safeParse((await params).orderNumber);
  const receipt = await readOrderReceipt();
  if (!parsed.success || !receipt || receipt.orderNumber !== parsed.data.toUpperCase()) {
    notFound();
  }
  let session;
  try {
    session = await paymentService.cardSession(receipt.orderNumber, receipt.email);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      notFound();
    }
    throw error;
  }
  const confirmation = `/order-confirmation/${encodeURIComponent(session.orderNumber)}`;
  if (!session.clientSecret || !session.publishableKey) {
    redirect(confirmation);
  }
  const amountLabel = formatMoney(session.amount, session.currency);

  return (
    <div className="checkout-page">
      <div className="mx-auto max-w-[42rem] px-6 md:px-20">
        <header className="section-intro checkout-intro">
          <span className="section-intro-eyebrow">Payment</span>
          <h1 className="section-intro-title">Pay for order {session.orderNumber}</h1>
          <p className="section-intro-description">
            Your items are reserved for 30 minutes. Enter your card to pay {amountLabel}.
          </p>
        </header>
        <CardPaymentForm
          orderNumber={session.orderNumber}
          clientSecret={session.clientSecret}
          publishableKey={session.publishableKey}
          amountLabel={amountLabel}
        />
      </div>
    </div>
  );
}
