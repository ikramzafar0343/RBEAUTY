import { Mail, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";

import { DELIVERY_COUNTRY, formatCityLine } from "@/constants/address";
import { Card, CardHeader } from "@/features/admin/ui/Card";
import type { OrderRecord } from "@/types/order";

function ContactRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5 text-[13.5px]">
      <span aria-hidden="true" className="text-(--a-fg-3) [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </li>
  );
}

const linkClass = "text-(--a-primary) underline-offset-2 hover:underline";

export function OrderCustomerCard({ order, whatsappUrl }: { order: OrderRecord; whatsappUrl: string | null }) {
  return (
    <Card aria-labelledby="order-customer-heading">
      <CardHeader id="order-customer-heading" title="Customer" />
      <div className="flex flex-col gap-5 px-5 pb-5">
        <div>
          <p className="text-[14px] font-medium">{order.customer}</p>
          <p className="text-[12.5px] text-(--a-fg-3)">{order.userId ? "Registered customer" : "Guest checkout"}</p>
        </div>
        <ul className="flex flex-col gap-2">
          <ContactRow icon={<Mail />}>
            <a href={`mailto:${order.email}`} className={linkClass}>
              {order.email}
            </a>
          </ContactRow>
          {order.phone ? (
            <ContactRow icon={<Phone />}>
              <a href={`tel:${order.phone.replace(" ext. ", ";ext=").replace(/ /g, "")}`} className={linkClass}>
                {order.phone}
              </a>
            </ContactRow>
          ) : null}
          {whatsappUrl ? (
            <ContactRow icon={<MessageCircle />}>
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className={linkClass}>
                Send order confirmation on WhatsApp
              </a>
            </ContactRow>
          ) : null}
        </ul>
        <div>
          <h3 className="mb-1 text-[12px] font-semibold tracking-[0.06em] text-(--a-fg-3) uppercase">
            Shipping address
          </h3>
          <address className="text-[13.5px] leading-relaxed text-(--a-fg-2) not-italic">
            {order.customer}
            <br />
            {order.shipping.address}
            <br />
            {order.shipping.address2 ? (
              <>
                {order.shipping.address2}
                <br />
              </>
            ) : null}
            {formatCityLine(order.shipping)}
            <br />
            {DELIVERY_COUNTRY}
          </address>
        </div>
        {order.notes ? (
          <div>
            <h3 className="mb-1 text-[12px] font-semibold tracking-[0.06em] text-(--a-fg-3) uppercase">
              Customer note
            </h3>
            <p className="text-[13.5px] whitespace-pre-line text-(--a-fg-2)">{order.notes}</p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
