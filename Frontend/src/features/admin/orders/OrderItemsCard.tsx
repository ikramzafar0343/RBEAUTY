import { ImageOff } from "lucide-react";

import { CmsImage } from "@/components/media/cms-image";
import { formatMoney } from "@/constants/commerce";
import { Card, CardHeader } from "@/features/admin/ui/Card";
import type { OrderItemRecord, OrderRecord } from "@/types/order";

function Customization({ item }: { item: OrderItemRecord }) {
  const custom = item.customization;
  if (!custom) {
    return null;
  }
  return (
    <div className="mt-2 rounded-[9px] border border-(--a-border) bg-(--a-subtle) px-3 py-2 text-[12.5px] text-(--a-fg-2)">
      <p className="font-medium text-(--a-fg)">Personalised: {custom.name}</p>
      {custom.color ? (
        <p className="mt-0.5 flex items-center gap-1.5">
          Thread colour
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-full border border-(--a-border-strong)"
            style={{ background: custom.color }}
          />
          {custom.color}
        </p>
      ) : null}
      {custom.notes ? <p className="mt-0.5">Notes: {custom.notes}</p> : null}
      {custom.logoUrl ? (
        <a
          href={custom.logoUrl.replace(/^\/uploads\//, "/media/")}
          target="_blank"
          rel="noreferrer"
          className="mt-1.5 inline-flex items-center gap-2 text-(--a-primary) underline-offset-2 hover:underline"
        >
          <CmsImage
            src={custom.logoUrl}
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-[6px] border border-(--a-border) bg-white object-contain"
          />
          Open uploaded logo
        </a>
      ) : null}
    </div>
  );
}

export function OrderItemsCard({ order, currency }: { order: OrderRecord; currency: string }) {
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Card aria-labelledby="order-items-heading">
      <CardHeader id="order-items-heading" title="Items" description={`${units} item${units === 1 ? "" : "s"}`} />
      <ul className="border-t border-(--a-border)">
        {order.items.map((item, index) => (
          <li
            key={`${item.productId}-${item.size ?? ""}-${item.color ?? ""}-${index}`}
            className="flex gap-3.5 border-b border-(--a-border) px-5 py-4 last:border-b-0"
          >
            <span className="relative size-16 shrink-0 overflow-hidden rounded-[10px] border border-(--a-border) bg-(--a-muted-bg)">
              {item.imageUrl ? (
                <CmsImage src={item.imageUrl} alt="" fill sizes="64px" className="object-cover" />
              ) : (
                <ImageOff aria-hidden="true" className="absolute inset-0 m-auto size-5 text-(--a-fg-3)" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium">{item.name}</p>
              <p className="mt-0.5 text-[12.5px] text-(--a-fg-3)">
                {[item.sku, item.size, item.color].filter(Boolean).join(" · ")}
              </p>
              <Customization item={item} />
            </div>
            <div className="shrink-0 text-right text-[13.5px] tabular-nums">
              <p className="text-(--a-fg-2)">
                {formatMoney(item.price, currency)} × {item.quantity}
              </p>
              <p className="mt-0.5 font-medium">{formatMoney(item.price * item.quantity, currency)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function OrderTotalsCard({ order, currency }: { order: OrderRecord; currency: string }) {
  const rows: Array<{ label: string; value: string }> = [
    { label: "Subtotal", value: formatMoney(order.subtotal, currency) },
  ];
  if (order.discountAmount > 0) {
    rows.push({
      label: `Discount${order.promoCode ? ` (${order.promoCode})` : ""}`,
      value: `−${formatMoney(order.discountAmount, currency)}`,
    });
  }
  rows.push({ label: "Shipping", value: order.shippingFee > 0 ? formatMoney(order.shippingFee, currency) : "Free" });
  if (order.taxAmount > 0) {
    rows.push({ label: order.taxLabel || "Tax", value: formatMoney(order.taxAmount, currency) });
  }
  return (
    <Card aria-labelledby="order-payment-heading">
      <CardHeader
        id="order-payment-heading"
        title="Payment"
        description={order.paymentMethod === "cod" ? "Cash on delivery" : "Card payment (Stripe)"}
      />
      <dl className="flex flex-col gap-2 px-5 pb-5 text-[13.5px]">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4">
            <dt className="text-(--a-fg-2)">{row.label}</dt>
            <dd className="tabular-nums">{row.value}</dd>
          </div>
        ))}
        <div className="mt-1 flex justify-between gap-4 border-t border-(--a-border) pt-3 text-[15px] font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatMoney(order.total, currency)}</dd>
        </div>
      </dl>
    </Card>
  );
}
