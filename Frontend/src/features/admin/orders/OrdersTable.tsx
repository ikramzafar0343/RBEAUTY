import { Pencil } from "lucide-react";

import { formatMoney } from "@/constants/commerce";
import { deleteBlockReason } from "@/constants/order-status";
import { formatAdminDate } from "@/features/admin/model/dates";
import { withListQuery } from "@/features/admin/model/returnPath";
import { Badge } from "@/features/admin/ui/Badge";
import { ButtonLink } from "@/features/admin/ui/Button";
import { OrderStatusBadge, PaymentStatusBadge } from "@/features/admin/ui/StatusBadge";
import { RowLink, Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { OrderRecord } from "@/types/order";

import { DeleteOrderButton } from "./DeleteOrderButton";
import { orderMoneyNotice } from "./moneyNotice";

export function orderHref(orderNumber: string): string {
  return `/admin/orders/${encodeURIComponent(orderNumber)}`;
}

function itemCount(order: OrderRecord): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** Payment state plus a flag when the money needs a decision. Shown at every width. */
function PaymentCell({ order }: { order: OrderRecord }) {
  const notice = orderMoneyNotice(order);
  return (
    <div className="flex flex-col items-start gap-1">
      <PaymentStatusBadge order={order} />
      {notice && order.paymentStatus !== "disputed" ? <Badge tone="danger">{notice.label}</Badge> : null}
    </div>
  );
}

export function OrdersTable({
  orders,
  currency,
  canDelete = false,
  listQuery = "",
}: {
  orders: readonly OrderRecord[];
  currency: string;
  canDelete?: boolean;
  /** Query string of this list, so the order page can lead back to it. */
  listQuery?: string | undefined;
}) {
  return (
    <Table label="Orders">
      <thead>
        <tr>
          <Th>Order</Th>
          <Th className="hidden md:table-cell">Date</Th>
          <Th className="hidden sm:table-cell">Customer</Th>
          <Th className="hidden 2xl:table-cell">Items</Th>
          <Th className="hidden lg:table-cell">Payment</Th>
          <Th className="hidden sm:table-cell">Status</Th>
          <Th className="text-right">Total</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => {
          const units = itemCount(order);
          const href = withListQuery(orderHref(order.orderNumber), listQuery);
          return (
            <Tr key={order.id}>
              <Td className="whitespace-nowrap">
                <RowLink href={href}>#{order.orderNumber}</RowLink>
                <p className="max-w-[8.5rem] truncate text-[12px] text-(--a-fg-3) sm:hidden">{order.customer}</p>
                <p className="text-[12px] text-(--a-fg-3) md:hidden">{formatAdminDate(order.createdAt)}</p>
                <div className="mt-1 lg:hidden">
                  <PaymentCell order={order} />
                </div>
              </Td>
              <Td className="hidden whitespace-nowrap text-(--a-fg-2) md:table-cell">
                {formatAdminDate(order.createdAt)}
              </Td>
              <Td className="hidden max-w-[14rem] sm:table-cell">
                <p className="truncate">{order.customer}</p>
                <p className="truncate text-[12px] text-(--a-fg-3)">{[order.shipping.city, order.shipping.state].filter(Boolean).join(", ")}</p>
              </Td>
              <Td className="hidden whitespace-nowrap text-(--a-fg-2) tabular-nums 2xl:table-cell">
                {units} item{units === 1 ? "" : "s"}
              </Td>
              <Td className="hidden lg:table-cell">
                <PaymentCell order={order} />
              </Td>
              <Td className="hidden sm:table-cell">
                <OrderStatusBadge status={order.status} />
              </Td>
              <Td className="text-right font-medium whitespace-nowrap tabular-nums">
                {formatMoney(order.total, order.currency || currency)}
                <div className="mt-1 sm:hidden">
                  <OrderStatusBadge status={order.status} />
                </div>
              </Td>
              <Td className="text-right">
                <div className="inline-flex items-center justify-end gap-1">
                  <ButtonLink href={href} variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label={`Edit order #${order.orderNumber}`}>
                    <Pencil aria-hidden="true" />
                  </ButtonLink>
                  {canDelete && !order.unmatchedPayment && deleteBlockReason(order) === null ? (
                    <DeleteOrderButton orderId={order.id} orderNumber={order.orderNumber} compact />
                  ) : null}
                </div>
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}
