"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { Badge } from "@/features/admin/ui/Badge";
import { Button } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ConfirmDialog } from "@/features/admin/ui/Dialog";
import { Field, Input } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { Switch } from "@/features/admin/ui/Switch";
import type { PaymentSettings } from "@/lib/api/payments";

import { savePaymentKeysAction, setPaymentMethodsAction, setupStripeWebhookAction, testStripeAction } from "./actions";

function Step({ done, label }: { done: boolean; label: string }) {
  const Icon = done ? CheckCircle2 : CircleAlert;
  return (
    <li className="flex items-center gap-2 text-[13px]">
      <Icon aria-hidden="true" className={done ? "size-4 text-(--a-success)" : "size-4 text-(--a-fg-3)"} />
      <span className={done ? "text-(--a-fg)" : "text-(--a-fg-2)"}>{label}</span>
    </li>
  );
}

/**
 * Stripe keys (secrets are write-only: only the last 4 characters come back), connection test,
 * one-click webhook and the checkout method switches.
 */
export function PaymentSettingsForm({ initial }: { initial: PaymentSettings }) {
  const id = useId();
  const [settings, setSettings] = useState(initial);
  const [keys, setKeys] = useState({ publishableKey: "", secretKey: "", webhookSecret: "" });
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [notices, setNotices] = useState<readonly string[]>([]);
  /** Why the admin must confirm the new secret key; null = nothing to confirm. */
  const [confirmText, setConfirmText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (work: () => Promise<ActionResult<PaymentSettings>>, success: string) =>
    startTransition(async () => {
      const result = await callAction(work);
      if (!result.ok) {
        setErrors(result.fields ?? {});
        if (result.fields?.confirmOpenPayments) {
          setConfirmText(result.fields.confirmOpenPayments);
          return;
        }
        notifyFailure(result);
        return;
      }
      setErrors({});
      setSettings(result.data);
      setNotices(result.data.notices ?? []);
      toast.success(success);
    });

  const saveKeys = (confirmOpenPayments: boolean) =>
    run(async () => {
      const result = await savePaymentKeysAction({ ...keys, confirmOpenPayments, version: settings.version });
      setConfirmText(null);
      if (result.ok) {
        setKeys({ publishableKey: "", secretKey: "", webhookSecret: "" });
      }
      return result;
    }, "Keys saved");

  const submitKeys = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveKeys(false);
  };

  const keysSaved = Boolean(settings.publishableKey && settings.secretKeyLast4);
  const verified = Boolean(settings.verifiedAt);
  const ready = keysSaved && verified && settings.webhookConfigured;

  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        {notices.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-[9px] bg-(--a-warning-soft) px-3.5 py-2.5 text-[13.5px]">
            {notices.map((notice) => (
              <li key={notice}>{notice}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <Card>
        <CardHeader
          title="Payment methods at checkout"
          description="At least one method stays on. Changes apply to the next checkout."
        />
        <CardBody className="flex flex-col gap-3">
          <Switch
            id={`${id}-card`}
            checked={settings.stripeEnabled}
            disabled={pending || (!ready && !settings.stripeEnabled)}
            onCheckedChange={(cardEnabled) =>
              run(() => setPaymentMethodsAction({ cardEnabled, codEnabled: settings.codEnabled, version: settings.version }), "Saved")
            }
            label="Card payments (Stripe, USD)"
            description={ready ? "Customers pay by card on the checkout page." : "Finish the Stripe steps below to turn this on."}
          />
          <Switch
            id={`${id}-cod`}
            checked={settings.codEnabled}
            disabled={pending}
            onCheckedChange={(codEnabled) =>
              run(() => setPaymentMethodsAction({ codEnabled, cardEnabled: settings.stripeEnabled, version: settings.version }), "Saved")
            }
            label="Cash on delivery"
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Stripe"
          description="Keys from Stripe Dashboard → Developers → API keys. Test keys work before your account is approved."
          action={
            settings.stripeMode ? (
              <Badge tone={settings.stripeMode === "live" ? "success" : "warning"}>
                {settings.stripeMode === "live" ? "Live mode" : "Test mode"}
              </Badge>
            ) : null
          }
        />
        <CardBody className="flex flex-col gap-5">
          <ol className="flex flex-col gap-1.5" aria-label="Setup progress">
            <Step done={keysSaved} label={keysSaved ? `Keys saved (secret …${settings.secretKeyLast4})` : "Save your keys"} />
            <Step
              done={verified}
              label={verified ? `Connected to ${settings.accountName || settings.accountId || "Stripe"}` : "Connect and test"}
            />
            <Step
              done={settings.webhookConfigured}
              label={settings.webhookConfigured ? `Webhook set up (…${settings.webhookSecretLast4})` : "Set up the webhook"}
            />
          </ol>

          <form className="flex flex-col gap-3" onSubmit={submitKeys} autoComplete="off">
            <Field label="Publishable key" htmlFor={`${id}-pk`} error={errors.publishableKey} hint={settings.publishableKey || "pk_test_… or pk_live_…"}>
              <Input
                id={`${id}-pk`}
                value={keys.publishableKey}
                onChange={(event) => setKeys((current) => ({ ...current, publishableKey: event.target.value }))}
                placeholder={settings.publishableKey ? "Leave blank to keep the saved key" : "pk_test_…"}
                spellCheck={false}
              />
            </Field>
            <Field
              label="Secret key"
              htmlFor={`${id}-sk`}
              error={errors.secretKey}
              hint="Stored encrypted and never shown again. A different key switches cards off until you test it and set up the webhook again."
            >
              <Input
                id={`${id}-sk`}
                type="password"
                value={keys.secretKey}
                onChange={(event) => setKeys((current) => ({ ...current, secretKey: event.target.value }))}
                placeholder={settings.secretKeyLast4 ? `Saved …${settings.secretKeyLast4}` : "sk_test_…"}
                autoComplete="new-password"
                spellCheck={false}
              />
            </Field>
            <Field
              label="Webhook signing secret (optional)"
              htmlFor={`${id}-wh`}
              error={errors.webhookSecret}
              hint={`Only if you create the webhook yourself in Stripe for ${settings.webhookUrl}.`}
            >
              <Input
                id={`${id}-wh`}
                type="password"
                value={keys.webhookSecret}
                onChange={(event) => setKeys((current) => ({ ...current, webhookSecret: event.target.value }))}
                placeholder={settings.webhookSecretLast4 ? `Saved …${settings.webhookSecretLast4}` : "whsec_…"}
                autoComplete="new-password"
                spellCheck={false}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" disabled={pending || !(keys.publishableKey || keys.secretKey || keys.webhookSecret)}>
                Save keys
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending || !keysSaved}
                onClick={() => run(() => testStripeAction(settings.version), "Stripe connected")}
              >
                Connect and test
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending || !verified}
                onClick={() => run(() => setupStripeWebhookAction(settings.version), "Webhook set up")}
              >
                {settings.webhookConfigured ? "Recreate webhook" : "Set up webhook"}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
      <ConfirmDialog
        open={confirmText !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setConfirmText(null);
          }
        }}
        title="Change the secret key anyway?"
        description={confirmText ?? ""}
        confirmLabel="Change key"
        cancelLabel="Keep the old key"
        tone="danger"
        pending={pending}
        onConfirm={() => saveKeys(true)}
      />
    </div>
  );
}
