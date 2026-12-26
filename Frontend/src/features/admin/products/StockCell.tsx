"use client";

import { Check } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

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
  const [shown, setShown] = useState(stock);
  if (shown !== stock) {
    // Newer stock arrived (a sale, another admin, our own save): show it unless a new number is being typed.
    setShown(stock);
    setValue((typed) => (typed === String(shown) ? String(stock) : typed));
  }
  const [pending, startTransition] = useTransition();
  const next = Number(value);
  const changed = value !== "" && Number.isInteger(next) && next !== stock;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed) {
      return;
    }
    startTransition(async () => {
      const result = await callAction(() => updateProductStockAction(productId, next, { version, stock }));
      if (result.ok) {
        toast.success(`${title}: ${result.data.stock} in stock`);
        return;
      }
      if (result.kind === "conflict") {
        toast.error(`The stock of ${title} changed while you were typing. Check the current number and save again.`);
        return;
      }
      notifyFailure(result);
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
      {changed ? <span className="text-[12px] whitespace-nowrap text-(--a-fg-2)">now {stock}</span> : null}
      {changed ? (
        <Button type="submit" size="icon" variant="primary" disabled={pending} aria-label={`Save stock for ${title}`} className="size-8">
          <Check aria-hidden="true" />
        </Button>
      ) : null}
    </form>
  );
}
