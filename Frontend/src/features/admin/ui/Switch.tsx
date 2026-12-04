"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export function Switch({
  id,
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode | undefined;
  disabled?: boolean | undefined;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[13.5px] font-medium">{label}</span>
        {description ? <span className="mt-0.5 block text-[12.5px] text-(--a-fg-3)">{description}</span> : null}
      </label>
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className={cn(
          "relative mt-0.5 inline-flex h-[22px] w-[38px] shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
          "bg-(--a-border-strong) data-[state=checked]:bg-(--a-primary)",
        )}
      >
        <SwitchPrimitive.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform duration-150 data-[state=checked]:translate-x-[17px]" />
      </SwitchPrimitive.Root>
    </div>
  );
}
