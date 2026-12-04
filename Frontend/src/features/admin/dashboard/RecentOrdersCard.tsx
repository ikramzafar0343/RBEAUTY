import { ShoppingBag } from "lucide-react";

import { formatMoney } from "@/constants/commerce";
import { formatAdminDate } from "@/features/admin/model/dates";
import { ButtonLink } from "@/features/admin/ui/Button";
import { Card, CardHeader } from "@/features/admin/ui/Card";
import { EmptyState } from "@/features/admin/ui/Page";
import { OrderStatusBadge } from "@/features/admin/ui/StatusBadge";
import { RowLink, Table, Td, Th, Tr } from "@/features/admin/ui/Table";
import type { OrderRecord } from "@/types/order";

export function RecentOrdersCard({ orders, currency }: { orders: readonly OrderRecord[]; currency: string }) {
  return (
    <Card aria-labelledby="recent-orders-heading">
      <CardHeader
        id="recent-orders-heading"
        title="Recent orders"
        action={
          orders.length > 0 ? (
            <ButtonLink href="/admin/orders" variant="ghost" size="sm">
              View all
            </ButtonLink>
          ) : null
        }
      />
      {orders.length === 0 ? (
        <EmptyState
          compact
          icon={<ShoppingBag />}
          title="No orders yet"
          description="When customers check out, their orders will appear here so you can fulfil them."
        />
      ) : (
        <Table label="Recent orders">
          <thead>
            <tr>
              <Th>Order</Th>
              <Th className="hidden sm:table-cell">Customer</Th>
              <Th className="hidden sm:table-cell">Status</Th>
              <Th className="text-right">Total</Th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <Tr key={order.id}>
                <Td className="whitespace-nowrap">
                  <RowLink href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}>#{order.orderNumber}</RowLink>
                  <p className="text-[12.5px] text-(--a-fg-3)">{formatAdminDate(order.createdAt)}</p>
                </Td>
                <Td className="hidden max-w-[14rem] truncate text-(--a-fg-2) sm:table-cell">{order.customer}</Td>
                <Td className="hidden sm:table-cell">
                  <OrderStatusBadge status={order.status} />
                </Td>
                <Td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatMoney(order.total, order.currency || currency)}
                  <div className="mt-1 sm:hidden">
                    <OrderStatusBadge status={order.status} />
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
