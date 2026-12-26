"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ORDER_STATUS_LABELS, ORDER_STATUS_TRANSITIONS, type OrderStatus } from "@/constants/order-status";
import { Button } from "@/features/admin/ui/Button";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { updateOrderStatusAction } from "./actions";

type StepCopy = { action: string; title: string; description: string; done: string };

/** Statuses an order can move *to* (nothing transitions back to pending). */
type TargetStatus = Exclude<OrderStatus, "pending">;

function isTarget(status: OrderStatus): status is TargetStatus {
  return status !== "pending";
}

const STEP_COPY: Record<TargetStatus, StepCopy> = {
  processing: {
    action: "Confirm order",
    title: "Confirm this order?",
    description: "The order moves to Processing so your team knows to pack it.",
    done: "Order confirmed",
  },
  shipped: {
    action: "Mark as shipped",
    title: "Mark this order as shipped?",
    description: "Add the courier tracking number below so the customer can follow the parcel.",
    done: "Order marked as shipped",
  },
  delivered: {
    action: "Mark as delivered",
    title: "Mark this order as delivered?",
    description: "Use this once the courier confirms delivery and cash has been collected.",
    done: "Order marked as delivered",
  },
  cancelled: {
    action: "Cancel order",
    title: "Cancel this order?",
    description: "Reserved stock goes back into inventory. This can't be undone.",
    done: "Order cancelled",
  },
};

export function OrderStatusActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [target, setTarget] = useState<TargetStatus | null>(null);
  const [pending, startTransition] = useTransition();
  const next = ORDER_STATUS_TRANSITIONS[status].filter(isTarget);
  const forward = next.filter((value) => value !== "cancelled");
  const canCancel = next.includes("cancelled");

  if (next.length === 0) {
    return (
      <p className="text-[13.5px] text-(--a-fg-2)">
        This order is {ORDER_STATUS_LABELS[status].toLowerCase()}. No further status changes are possible.
      </p>
    );
  }

  const confirm = () => {
    if (!target) {
      return;
    }
    startTransition(async () => {
      const result = await updateOrderStatusAction(orderId, target);
      if (result.ok) {
        toast.success(STEP_COPY[target].done);
        setTarget(null);
      } else {
        notifyFailure(result);
      }
    });
  };

  const copy = target ? STEP_COPY[target] : null;
  const description =
    target === "cancelled" && status === "shipped"
      ? "The parcel has already left, so stock is not returned to inventory. This can't be undone."
      : (copy?.description ?? "");

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {forward.map((value) => (
          <Button key={value} variant="primary" onClick={() => setTarget(value)}>
            {STEP_COPY[value].action}
          </Button>
        ))}
        {canCancel ? (
          <Button variant="dangerGhost" onClick={() => setTarget("cancelled")}>
            {STEP_COPY.cancelled.action}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setTarget(null);
          }
        }}
        title={copy?.title ?? ""}
        description={description}
        confirmLabel={copy?.action ?? ""}
        tone={target === "cancelled" ? "danger" : "primary"}
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
