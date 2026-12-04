"use client";

import { Check } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";

import { updateProductStockAction } from "./actions";

/** Inline quantity editor for the products table (sits above the row link). */
export function StockCell({
  productId,
  title,
  stock,
  version,
  low,
}: {
  productId: string;
  title: string;
  stock: number;
  version: number;
  low: boolean;
}) {
  const [value, setValue] = useState(String(stock));
  const [pending, startTransition] = useTransition();
  const next = Number(value);
  const changed = value !== "" && Number.isInteger(next) && next !== stock;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed) {
      return;
    }
    startTransition(async () => {
      const result = await updateProductStockAction(productId, next, version);
      if (result.ok) {
        toast.success(`${title}: ${result.data.stock} in stock`);
        return;
      }
      toast.error(result.error);
      setValue(String(stock));
    });
  };

  return (
    <form onSubmit={submit} className="relative z-10 flex items-center gap-1.5">
      <input
        value={value}
        inputMode="numeric"
        aria-label={`Quantity in stock for ${title}`}
        onChange={(event) => setValue(event.target.value.replace(/[^\d]/g, ""))}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setValue(String(stock));
          }
        }}
        disabled={pending}
        className={`h-8 w-[72px] rounded-[8px] border bg-(--a-surface) px-2.5 text-[13.5px] tabular-nums focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none ${
          low ? "border-(--a-warning) text-(--a-fg)" : "border-(--a-border-strong)"
        }`}
      />
      {changed ? (
        <Button type="submit" size="icon" variant="primary" disabled={pending} aria-label={`Save stock for ${title}`} className="size-8">
          <Check aria-hidden="true" />
        </Button>
      ) : null}
    </form>
  );
}
