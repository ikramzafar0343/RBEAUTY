"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { callAction } from "@/features/admin/ui/callAction";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { setPromoActiveAction } from "./actions";

/** Activate immediately; deactivating asks first because shoppers mid-checkout lose the code. */
export function PromoActiveToggle({ promoId, code, active }: { promoId: string; code: string; active: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const apply = (next: boolean) => {
    startTransition(async () => {
      const result = await callAction(() => setPromoActiveAction(promoId, next));
      if (result.ok) {
        toast.success(`${code} ${next ? "activated" : "deactivated"}`);
        setConfirming(false);
      } else {
        notifyFailure(result);
      }
    });
  };

  return (
    <>
      <SwitchPrimitive.Root
        checked={active}
        disabled={pending}
        aria-label={`${code} active`}
        onCheckedChange={(next) => (next ? apply(true) : setConfirming(true))}
        className="relative z-10 inline-flex h-[22px] w-[38px] shrink-0 cursor-pointer items-center rounded-full bg-(--a-border-strong) transition-colors disabled:cursor-wait disabled:opacity-60 data-[state=checked]:bg-(--a-primary)"
      >
        <SwitchPrimitive.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform duration-150 data-[state=checked]:translate-x-[17px]" />
      </SwitchPrimitive.Root>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!pending) {
            setConfirming(open);
          }
        }}
        title={`Deactivate ${code}?`}
        description="Customers won't be able to use this code until you turn it back on."
        confirmLabel="Deactivate"
        tone="danger"
        pending={pending}
        onConfirm={() => apply(false)}
      />
    </>
  );
}
