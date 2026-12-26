"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/admin/ui/Button";
import { callAction } from "@/features/admin/ui/callAction";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { Field, Input, Select, Textarea } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import { Switch } from "@/features/admin/ui/Switch";
import type { AiProvider, SupportSettings } from "@/lib/api/support-config";

import { saveSupportSettingsAction } from "./actions";

/** Chat on/off, assistant behaviour, handoff limit, reply emails and which AI provider (if any) is used. */
export function AssistantSettingsForm({ initial, providers, canEdit }: { initial: SupportSettings; providers: AiProvider[]; canEdit: boolean }) {
  const id = useId();
  const [settings, setSettings] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof SupportSettings>(key: K, value: SupportSettings[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => saveSupportSettingsAction({ ...draft, version: settings.version }));
      if (!result.ok) {
        setErrors(result.fields ?? {});
        notifyFailure(result);
        return;
      }
      setErrors({});
      setSettings(result.data);
      setDraft(result.data);
      toast.success("Chat settings saved");
    });
  };

  return (
    <Card>
      <CardHeader
        title="Chat settings"
        description={canEdit ? "Applies to the chat button on every storefront page." : "Only the super admin can change these."}
      />
      <CardBody>
        <form className="flex flex-col gap-4" onSubmit={save}>
          <fieldset disabled={!canEdit || pending} className="flex flex-col gap-4">
            <Switch id={`${id}-widget`} checked={draft.widgetEnabled} onCheckedChange={(value) => set("widgetEnabled", value)} label="Show the chat button" description="Off hides it from the storefront completely." />
            <Switch
              id={`${id}-assistant`}
              checked={draft.assistantEnabled}
              onCheckedChange={(value) => set("assistantEnabled", value)}
              label="Assistant answers first"
              description="Off sends every new chat straight to your team."
            />
            <Field label="Greeting" htmlFor={`${id}-greeting`} error={errors.greeting}>
              <Textarea id={`${id}-greeting`} className="min-h-16" maxLength={500} value={draft.greeting} onChange={(event) => set("greeting", event.target.value)} />
            </Field>
            <Field
              label="Hand over to a person after"
              htmlFor={`${id}-threshold`}
              error={errors.handoffThreshold}
              hint="Assistant answers in one chat before it passes the customer to your team. Customers can also ask for a person at any time."
            >
              <Input
                id={`${id}-threshold`}
                type="number"
                min={1}
                max={50}
                className="w-28"
                value={draft.handoffThreshold}
                onChange={(event) => set("handoffThreshold", Number(event.target.value) || 1)}
              />
            </Field>
            <Switch
              id={`${id}-email`}
              checked={draft.emailOnReply}
              onCheckedChange={(value) => set("emailOnReply", value)}
              label="Email the customer when the team replies"
              description="Only when they left an email in the chat."
            />
            <Switch
              id={`${id}-ai`}
              checked={draft.aiEnabled}
              onCheckedChange={(value) => set("aiEnabled", value)}
              label="Use AI to word answers"
              description={providers.length === 0 ? "Add a provider below first." : "Free-tier limits apply; if the provider fails, the built-in answer is used."}
            />
            {draft.aiEnabled ? (
              <Field label="AI provider" htmlFor={`${id}-provider`} error={errors.activeProviderId}>
                <Select id={`${id}-provider`} value={draft.activeProviderId ?? ""} onChange={(event) => set("activeProviderId", event.target.value || null)}>
                  <option value="">Choose…</option>
                  {providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name} · {provider.model}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </fieldset>
          {canEdit ? (
            <div>
              <Button type="submit" variant="primary" disabled={!dirty || pending}>
                {pending ? "Saving…" : "Save settings"}
              </Button>
            </div>
          ) : null}
        </form>
      </CardBody>
    </Card>
  );
}
