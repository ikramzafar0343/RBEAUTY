"use client";

import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { Field, Input } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";

import { updateOrderTrackingAction } from "./actions";

export function TrackingForm({
  orderId,
  trackingNumber,
  trackingUrl,
}: {
  orderId: string;
  trackingNumber: string;
  trackingUrl: string;
}) {
  const [values, setValues] = useState({ trackingNumber, trackingUrl });
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [pending, startTransition] = useTransition();
  const dirty = values.trackingNumber !== trackingNumber || values.trackingUrl !== trackingUrl;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => updateOrderTrackingAction(orderId, values));
      if (result.ok) {
        setErrors({});
        toast.success("Tracking details saved");
        return;
      }
      const fields = result.fields ?? {};
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        notifyFailure(result);
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5" noValidate>
      <Field label="Tracking number" htmlFor="trackingNumber" error={errors.trackingNumber}>
        <Input
          id="trackingNumber"
          value={values.trackingNumber}
          onChange={(event) => setValues((prev) => ({ ...prev, trackingNumber: event.target.value }))}
          placeholder="e.g. 1Z999AA10123456784"
          autoComplete="off"
        />
      </Field>
      <Field label="Tracking link" htmlFor="trackingUrl" optional error={errors.trackingUrl}>
        <Input
          id="trackingUrl"
          type="url"
          inputMode="url"
          value={values.trackingUrl}
          onChange={(event) => setValues((prev) => ({ ...prev, trackingUrl: event.target.value }))}
          placeholder="https://"
        />
      </Field>
      <div>
        <Button type="submit" variant="secondary" disabled={!dirty || pending} aria-busy={pending || undefined}>
          {pending ? "Saving…" : "Save tracking"}
        </Button>
      </div>
    </form>
  );
}
