"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formatMoney } from "@/constants/commerce";
import { fulfilmentBlockReason, heldPayment, isPaymentOpen, ORDER_STATUS_LABELS, ORDER_STATUS_TRANSITIONS, type OrderStatus } from "@/constants/order-status";
import { Button } from "@/features/admin/ui/Button";
import { callAction, CHECK_FIRST, moneyOutcomeUnknown } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import type { OrderRecord } from "@/types/order";

import { cancelOrderAction, updateOrderStatusAction } from "./actions";
import { type CancelChoice, CancelRefundChoice } from "./CancelRefundChoice";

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
    description: "The order moves to Processing and the customer gets an email that you are preparing it.",
    done: "Order confirmed",
  },
  shipped: {
    action: "Mark as shipped",
    title: "Mark this order as shipped?",
    description: "The customer gets an email with the tracking details saved on this page. Tracking you add later is emailed too.",
    done: "Order marked as shipped",
  },
  delivered: {
    action: "Mark as delivered",
    title: "Mark this order as delivered?",
    description: "Use this once the courier confirms delivery. The customer gets an email.",
    done: "Order marked as delivered",
  },
  cancelled: {
    action: "Cancel order",
    title: "Cancel this order?",
    description: "Reserved stock goes back into inventory and the customer gets an email. This can't be undone.",
    done: "Order cancelled",
  },
};

function stepDescription(target: TargetStatus, order: OrderRecord): string {
  if (target === "delivered" && order.paymentMethod === "cod") {
    return "Use this once the courier confirms delivery and cash has been collected. The customer gets an email.";
  }
  if (target === "cancelled" && order.status === "shipped") {
    return "The parcel has already left, so stock is not returned to inventory. The customer gets an email. This can't be undone.";
  }
  if (target === "cancelled" && isPaymentOpen(order)) {
    return `The customer's card payment is closed at Stripe first, so nothing can be charged. ${STEP_COPY.cancelled.description}`;
  }
  return STEP_COPY[target].description;
}

export function OrderStatusActions({
  order,
  status,
  refundable,
  canRefund,
}: {
  order: OrderRecord;
  status: OrderStatus;
  /** Card money that is neither refunded nor being refunded. */
  refundable: number;
  canRefund: boolean;
}) {
  const offerRefund = canRefund && refundable > 0;
  const [target, setTarget] = useState<TargetStatus | null>(null);
  const [choice, setChoice] = useState<CancelChoice>(order.paymentStatus === "disputed" ? "keep" : "refund");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const next = ORDER_STATUS_TRANSITIONS[status].filter(isTarget);
  const forward = next.filter((value) => value !== "cancelled");
  const canCancel = next.includes("cancelled");

  // An open dialog stays: it shows why the last try was refused, even when the order has changed since.
  if (next.length === 0 && target === null) {
    return (
      <p className="text-[13.5px] text-(--a-fg-2)">
        This order is {ORDER_STATUS_LABELS[status].toLowerCase()}. No further status changes are possible.
      </p>
    );
  }

  const blocked = forward[0] ? fulfilmentBlockReason(order, forward[0], refundable) : null;
  const holdsMoney = heldPayment(order) > 0;
  const refunds = target === "cancelled" && offerRefund && choice === "refund";
  const refundText = formatMoney(refundable, order.currency);

  const openDialog = (value: TargetStatus | null) => {
    setError(null);
    setTarget(value);
  };

  /** Resolves to false when the order was not cancelled; the dialog then shows why. */
  const cancelOrder = async (): Promise<boolean> => {
    const result = await callAction(() => cancelOrderAction(order.id, holdsMoney ? refunds : null), moneyOutcomeUnknown("cancellation"));
    if (!result.ok) {
      setError(result.error);
      if (result.kind === "sessionExpired") {
        notifyFailure(result);
      }
      return false;
    }
    const refund = result.data;
    if (refund?.status === "failed") {
      toast.error(`Order cancelled, but the refund was not made. Stripe said: ${refund.error ?? "no reason given"}`);
    } else if (refund?.status === "pending") {
      toast.success(`Order cancelled. Stripe is still processing the refund of ${formatMoney(refund.amount, order.currency)}.`);
    } else {
      toast.success(refund ? `Order cancelled and ${formatMoney(refund.amount, order.currency)} refunded` : STEP_COPY.cancelled.done);
    }
    return true;
  };

  const confirm = () => {
    if (!target) {
      return;
    }
    setError(null);
    startTransition(async () => {
      if (target === "cancelled") {
        if (!(await cancelOrder())) {
          return;
        }
      } else {
        const result = await callAction(() => updateOrderStatusAction(order.id, target), CHECK_FIRST);
        if (!result.ok) {
          notifyFailure(result);
          return;
        }
        toast.success(STEP_COPY[target].done);
      }
      setTarget(null);
    });
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {forward.map((value) => (
          <Button
            key={value}
            variant="primary"
            disabled={blocked !== null}
            aria-describedby={blocked ? "order-step-blocked" : undefined}
            onClick={() => openDialog(value)}
          >
            {STEP_COPY[value].action}
          </Button>
        ))}
        {canCancel ? (
          <Button variant="dangerGhost" onClick={() => openDialog("cancelled")}>
            {STEP_COPY.cancelled.action}
          </Button>
        ) : null}
      </div>
      {blocked ? (
        <p id="order-step-blocked" className="mt-3 text-[13.5px] text-(--a-fg-2)">
          {blocked}
        </p>
      ) : null}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            openDialog(null);
          }
        }}
        title={target ? STEP_COPY[target].title : ""}
        description={target ? stepDescription(target, order) : ""}
        confirmLabel={refunds ? `Cancel and refund ${refundText}` : target ? STEP_COPY[target].action : ""}
        cancelLabel={target === "cancelled" ? "Keep order" : undefined}
        tone={target === "cancelled" ? "danger" : "primary"}
        pending={pending}
        onConfirm={confirm}
      >
        {target === "cancelled" && holdsMoney ? (
          <CancelRefundChoice amount={refundText} offerRefund={offerRefund} canRefund={canRefund} choice={choice} onChange={setChoice} disabled={pending} />
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 rounded-[9px] bg-(--a-danger-soft) px-3.5 py-2.5 text-[13.5px]">
            {error}
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
