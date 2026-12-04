import { Check, CircleX } from "lucide-react";

import { ORDER_STATUS_LABELS, type OrderStatus } from "@/constants/order-status";
import { formatAdminDateTime } from "@/features/admin/model/dates";
import { cn } from "@/lib/cn";
import type { OrderRecord } from "@/types/order";

const FLOW: readonly OrderStatus[] = ["pending", "processing", "shipped", "delivered"];

const STEP_LABELS: Record<OrderStatus, string> = {
  pending: "Placed",
  processing: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: ORDER_STATUS_LABELS.cancelled,
};

/** Fulfilment progress: where the order is in Placed → Confirmed → Shipped → Delivered. */
export function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <p className="flex items-center gap-2 rounded-[10px] bg-(--a-muted-bg) px-3.5 py-3 text-[13.5px] text-(--a-fg-2)">
        <CircleX aria-hidden="true" className="size-4 text-(--a-fg-3)" />
        This order was cancelled and won&apos;t be fulfilled.
      </p>
    );
  }
  const reached = FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Fulfilment progress">
      {FLOW.map((step, index) => {
        const done = index <= reached;
        return (
          <li key={step} aria-current={index === reached ? "step" : undefined} className="flex flex-col gap-2">
            <span className={cn("h-1.5 rounded-full", done ? "bg-(--a-primary)" : "bg-(--a-muted-bg)")} />
            <span
              className={cn(
                "flex items-center gap-1 text-[12.5px]",
                done ? "font-medium text-(--a-fg)" : "text-(--a-fg-3)",
              )}
            >
              {done ? <Check aria-hidden="true" className="size-3.5 text-(--a-primary)" /> : null}
              {STEP_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type TimelineEvent = { id: string; title: string; detail?: string | undefined; at: string };

function timelineEvents(order: OrderRecord): TimelineEvent[] {
  const events: TimelineEvent[] = [
    {
      id: "placed",
      title: "Order placed",
      detail: `${order.customer} checked out with ${order.paymentMethod === "cod" ? "cash on delivery" : "online payment"}.`,
      at: order.createdAt,
    },
  ];
  if (order.cancelledAt) {
    events.push({
      id: "cancelled",
      title: "Order cancelled",
      detail: order.cancellationReason ?? undefined,
      at: order.cancelledAt,
    });
  } else if (order.updatedAt !== order.createdAt) {
    events.push({
      id: "updated",
      title: `Status: ${ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}`,
      detail: order.trackingNumber ? `Tracking ${order.trackingNumber}` : undefined,
      at: order.updatedAt,
    });
  }
  return events.reverse();
}

/** Recorded order history (newest first). The API keeps creation, last update and cancellation times. */
export function OrderTimeline({ order }: { order: OrderRecord }) {
  return (
    <ol className="relative flex flex-col gap-5 pl-6 before:absolute before:top-1.5 before:bottom-1.5 before:left-[5px] before:w-px before:bg-(--a-border-strong)">
      {timelineEvents(order).map((event, index) => (
        <li key={event.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-1 -left-6 size-[11px] rounded-full border-2 border-(--a-surface)",
              index === 0 ? "bg-(--a-primary)" : "bg-(--a-border-strong)",
            )}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-[13.5px] font-medium">{event.title}</p>
            <time dateTime={event.at} className="text-[12px] text-(--a-fg-3)">
              {formatAdminDateTime(event.at)}
            </time>
          </div>
          {event.detail ? <p className="mt-0.5 text-[13px] text-(--a-fg-2)">{event.detail}</p> : null}
        </li>
      ))}
    </ol>
  );
}
