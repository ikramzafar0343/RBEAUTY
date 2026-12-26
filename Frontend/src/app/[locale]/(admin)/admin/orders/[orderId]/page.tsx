import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ORDER_STATUS, type OrderStatus } from "@/constants/order-status";
import { hasPermission } from "@/constants/roles";
import { formatAdminDate } from "@/features/admin/model/dates";
import { listHref } from "@/features/admin/model/returnPath";
import { firstParam } from "@/features/admin/model/searchParams";
import { DeleteOrderButton } from "@/features/admin/orders/DeleteOrderButton";
import { OrderCustomerCard } from "@/features/admin/orders/OrderCustomerCard";
import { OrderItemsCard, OrderTotalsCard } from "@/features/admin/orders/OrderItemsCard";
import { OrderPaymentCard } from "@/features/admin/orders/OrderPaymentCard";
import { OrderStatusActions } from "@/features/admin/orders/OrderStatusActions";
import { OrderProgress, OrderTimeline } from "@/features/admin/orders/OrderTimeline";
import { PrintOrderButton } from "@/features/admin/orders/PrintOrderButton";
import { TrackingForm } from "@/features/admin/orders/TrackingForm";
import { requireAdminPage } from "@/features/admin/server/adminSession";
import { ButtonLink } from "@/features/admin/ui/Button";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { AdminPage, PageHeader } from "@/features/admin/ui/Page";
import { OrderStatusBadge } from "@/features/admin/ui/StatusBadge";
import { orderService } from "@/lib/api/orders";
import { orderNumberSchema } from "@/lib/api/path";
import { paymentService } from "@/lib/api/payments";
import { AppError } from "@/lib/app-error";
import { customerWhatsAppSendUrl } from "@/lib/order-whatsapp";
import { getPublishedStorefront } from "@/lib/storefront";
import type { OrderRecord } from "@/types/order";

type OrderParams = Promise<{ orderId: string }>;

export async function generateMetadata({ params }: { params: OrderParams }): Promise<Metadata> {
  const { orderId } = await params;
  return { title: `Order #${decodeURIComponent(orderId)}` };
}

const KNOWN_STATUSES: readonly string[] = Object.values(ORDER_STATUS);

function isOrderStatus(value: string): value is OrderStatus {
  return KNOWN_STATUSES.includes(value);
}

async function loadOrder(orderNumber: string): Promise<OrderRecord> {
  if (!orderNumberSchema.safeParse(orderNumber).success) {
    notFound();
  }
  try {
    return await orderService.getByOrderNumber(orderNumber);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      notFound();
    }
    throw error;
  }
}

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: OrderParams;
  searchParams: Promise<{ list?: string | string[] }>;
}) {
  const user = await requireAdminPage(["MANAGE_ORDERS"]);
  const { orderId } = await params;
  const ordersHref = listHref("/admin/orders", firstParam((await searchParams).list));
  const [order, storefront] = await Promise.all([loadOrder(decodeURIComponent(orderId)), getPublishedStorefront()]);
  const refunds = order.paymentMethod === "online" ? await paymentService.refunds(order.id) : [];
  const status: OrderStatus = isOrderStatus(order.status) ? order.status : "pending";
  const currency = order.currency || storefront.commerce.currency;
  const whatsappUrl = customerWhatsAppSendUrl({
    orderNumber: order.orderNumber,
    customer: order.customer,
    phone: order.phone,
    items: order.items,
    total: order.total,
    currency,
    supportPhone: storefront.content.supportPhone,
  });

  return (
    <AdminPage width="narrow">
      <PageHeader
        back={{ href: ordersHref, label: "Orders" }}
        title={`#${order.orderNumber}`}
        meta={<OrderStatusBadge status={order.status} />}
        description={`Placed ${formatAdminDate(order.createdAt)} by ${order.customer}`}
        actions={
          <>
            {whatsappUrl ? (
              <ButtonLink href={whatsappUrl} external variant="secondary">
                <MessageCircle aria-hidden="true" />
                WhatsApp customer
              </ButtonLink>
            ) : null}
            <PrintOrderButton />
          </>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card aria-labelledby="order-fulfilment-heading">
            <CardHeader
              id="order-fulfilment-heading"
              title="Fulfilment"
              description="Move the order forward as you pack, ship and deliver it."
            />
            <CardBody className="flex flex-col gap-5">
              <OrderProgress status={status} />
              <div className="print:hidden">
                <OrderStatusActions orderId={order.id} status={status} />
              </div>
            </CardBody>
          </Card>
          <OrderItemsCard order={order} currency={currency} />
          <OrderTotalsCard order={order} currency={currency} />
          <Card aria-labelledby="order-timeline-heading" className="print:hidden">
            <CardHeader id="order-timeline-heading" title="Timeline" />
            <CardBody>
              <OrderTimeline order={order} />
            </CardBody>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <OrderCustomerCard order={order} whatsappUrl={whatsappUrl} />
          <OrderPaymentCard
            order={order}
            currency={currency}
            refunds={refunds}
            canRefund={hasPermission(user.role, "REFUND_ORDERS")}
          />
          <Card aria-labelledby="order-tracking-heading" className="print:hidden">
            <CardHeader
              id="order-tracking-heading"
              title="Tracking"
              description="Shared with the customer on their order page."
            />
            <CardBody>
              <TrackingForm
                orderId={order.id}
                trackingNumber={order.trackingNumber ?? ""}
                trackingUrl={order.trackingUrl ?? ""}
              />
            </CardBody>
          </Card>
          {hasPermission(user.role, "DELETE_ORDERS") ? (
            <div className="flex justify-end print:hidden">
              <DeleteOrderButton orderId={order.id} orderNumber={order.orderNumber} returnTo={ordersHref} />
            </div>
          ) : null}
        </div>
      </div>
    </AdminPage>
  );
}
