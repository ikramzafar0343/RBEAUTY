import { Search } from "lucide-react";
import Link from "next/link";

import { PAYMENT_STATUS_LABELS } from "@/constants/order-status";
import { Button } from "@/features/admin/ui/Button";
import { Field, Input, Select } from "@/features/admin/ui/Field";

import { hasExtraFilters, type OrderFilters } from "./orderFilters";

/** Plain GET form: every filter lives in the URL, so a filtered list can be bookmarked and shared. */
export function OrderFilterBar({ action, filters, clearHref }: { action: string; filters: OrderFilters; clearHref: string }) {
  return (
    <form action={action} method="get" role="search" className="grid grid-cols-2 items-end gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_190px_150px_150px_auto]">
      {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
      <Field label="Search orders" htmlFor="order-q" className="col-span-2 lg:col-span-1">
        <div className="relative">
          <Search aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--a-fg-3)" />
          <Input id="order-q" type="search" name="q" maxLength={100} defaultValue={filters.q} placeholder="Order number, name, email or phone" className="pl-9" />
        </div>
      </Field>
      <Field label="Payment" htmlFor="order-payment" className="col-span-2 lg:col-span-1">
        <Select id="order-payment" name="payment" defaultValue={filters.payment ?? ""}>
          <option value="">Any payment</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="From" htmlFor="order-from">
        <Input id="order-from" type="date" name="from" defaultValue={filters.from} max={filters.to} />
      </Field>
      <Field label="To" htmlFor="order-to">
        <Input id="order-to" type="date" name="to" defaultValue={filters.to} />
      </Field>
      <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
        <Button type="submit" variant="secondary">
          Apply
        </Button>
        {hasExtraFilters(filters) ? (
          <Link href={clearHref} className="text-[13px] text-(--a-primary) underline-offset-4 hover:underline">
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
