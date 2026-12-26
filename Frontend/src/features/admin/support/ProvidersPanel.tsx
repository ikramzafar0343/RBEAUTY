"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/admin/ui/Badge";
import { Button } from "@/features/admin/ui/Button";
import { callAction, checkListFirst } from "@/features/admin/ui/callAction";
import { Card, CardBody, CardHeader } from "@/features/admin/ui/Card";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { Field, Input, Select } from "@/features/admin/ui/Field";
import { notifyFailure } from "@/features/admin/ui/notifyFailure";
import type { AiProvider } from "@/lib/api/support-config";

import { deleteProviderAction, saveProviderAction, testProviderAction } from "./actions";

const KINDS = [
  { id: "groq", label: "Groq", model: "llama-3.1-8b-instant" },
  { id: "gemini", label: "Google Gemini", model: "gemini-2.0-flash" },
  { id: "deepseek", label: "DeepSeek", model: "deepseek-chat" },
  { id: "openai_compatible", label: "Other (OpenAI-compatible)", model: "" },
] as const;

const EMPTY: { name: string; kind: string; baseUrl: string; model: string; apiKey: string; timeoutMs: number; maxTokens: number; dailyCap: number } = {
  name: "",
  kind: "groq",
  baseUrl: "",
  model: "llama-3.1-8b-instant",
  apiKey: "",
  timeoutMs: 6000,
  maxTokens: 300,
  dailyCap: 500,
};

/** AI provider keys: stored encrypted, shown as the last 4 characters, testable in one click. */
export function ProvidersPanel({ providers }: { providers: AiProvider[] }) {
  const id = useId();
  const [form, setForm] = useState<typeof EMPTY & { id?: string }>(EMPTY);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [pending, startTransition] = useTransition();
  const editing = Boolean(form.id);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(() => saveProviderAction({
        ...form,
        baseUrl: form.baseUrl.trim() || undefined,
        apiKey: form.apiKey.trim() || undefined,
      }), editing ? undefined : checkListFirst("the provider list"));
      if (!result.ok) {
        setErrors(result.fields ?? {});
        notifyFailure(result);
        return;
      }
      setErrors({});
      setForm(EMPTY);
      toast.success(editing ? "Provider updated" : "Provider added");
    });
  };

  const test = (providerId: string) =>
    startTransition(async () => {
      const result = await callAction(() => testProviderAction(providerId));
      if (!result.ok) {
        notifyFailure(result);
      } else if (result.data.ok) {
        toast.success(`Working · replied in ${result.data.latencyMs} ms`);
      } else {
        toast.error(`Provider error: ${result.data.error ?? "unknown"}`);
      }
    });

  return (
    <Card>
      <CardHeader title="AI providers" description="Optional. Paste a key from Groq, Google AI Studio (Gemini), DeepSeek or any OpenAI-compatible service." />
      <CardBody className="flex flex-col gap-5">
        {providers.length > 0 ? (
          <ul className="flex flex-col divide-y divide-(--a-border) rounded-[10px] border border-(--a-border)">
            {providers.map((provider) => (
              <li key={provider.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {provider.name} <span className="font-normal text-(--a-fg-3)">· {provider.model} · key …{provider.apiKeyLast4}</span>
                  </p>
                  <p className="text-[12px] text-(--a-fg-3)">
                    Today: {provider.requestsToday}/{provider.dailyCap} requests
                    {provider.averageLatencyMs !== null ? ` · ${provider.averageLatencyMs} ms avg` : ""}
                    {provider.failuresToday > 0 ? ` · ${provider.failuresToday} failed` : ""}
                  </p>
                  {provider.lastError ? <p className="text-[12px] text-(--a-danger)">Last error: {provider.lastError}</p> : null}
                </div>
                {provider.failuresToday > 0 ? <Badge tone="warning">Check key</Badge> : null}
                <Button size="sm" disabled={pending} onClick={() => test(provider.id)}>
                  Test
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() =>
                    setForm({
                      id: provider.id,
                      name: provider.name,
                      kind: provider.kind,
                      baseUrl: provider.baseUrl,
                      model: provider.model,
                      apiKey: "",
                      timeoutMs: provider.timeoutMs,
                      maxTokens: provider.maxTokens,
                      dailyCap: provider.dailyCap,
                    })
                  }>
                  Edit
                </Button>
                <ConfirmButton
                  action={() => deleteProviderAction(provider.id)}
                  title={`Remove ${provider.name}?`}
                  description="Its saved API key is deleted and the assistant stops using it. You need the key again to add it back."
                  confirmLabel="Remove provider"
                  success="Provider removed"
                  disabled={pending}
                  aria-label={`Remove ${provider.name}`}
                >
                  Remove
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}

        <form className="grid gap-3 sm:grid-cols-2" onSubmit={save} autoComplete="off">
          <p className="text-[13.5px] font-medium sm:col-span-2">{editing ? `Edit ${form.name}` : "Add a provider"}</p>
          <Field label="Service" htmlFor={`${id}-kind`}>
            <Select
              id={`${id}-kind`}
              value={form.kind}
              onChange={(event) => {
                const kind = KINDS.find((item) => item.id === event.target.value) ?? KINDS[0];
                setForm((current) => ({ ...current, kind: kind.id, model: kind.model || current.model, name: current.name || kind.label }));
              }}
            >
              {KINDS.map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Name" htmlFor={`${id}-name`} error={errors.name}>
            <Input id={`${id}-name`} required maxLength={80} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          </Field>
          <Field label="Model" htmlFor={`${id}-model`} error={errors.model}>
            <Input id={`${id}-model`} required maxLength={120} spellCheck={false} value={form.model} onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))} />
          </Field>
          <Field label="API key" htmlFor={`${id}-key`} error={errors.apiKey} hint={editing ? "Leave blank to keep the saved key." : "Stored encrypted; never shown again."}>
            <Input id={`${id}-key`} type="password" required={!editing} spellCheck={false} value={form.apiKey} onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))} />
          </Field>
          <Field
            label="Base URL"
            htmlFor={`${id}-url`}
            className="sm:col-span-2"
            error={errors.baseUrl}
            optional={form.kind !== "openai_compatible"}
            hint="https only. Leave blank for Groq, Gemini and DeepSeek."
          >
            <Input id={`${id}-url`} type="url" spellCheck={false} required={form.kind === "openai_compatible"} value={form.baseUrl} onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))} />
          </Field>
          <Field label="Daily request limit" htmlFor={`${id}-cap`} error={errors.dailyCap} hint="Keeps you inside the free tier.">
            <Input id={`${id}-cap`} type="number" min={1} max={100000} value={form.dailyCap} onChange={(event) => setForm((current) => ({ ...current, dailyCap: Number(event.target.value) || 1 }))} />
          </Field>
          <Field label="Timeout (ms)" htmlFor={`${id}-timeout`} error={errors.timeoutMs}>
            <Input id={`${id}-timeout`} type="number" min={1000} max={20000} step={500} value={form.timeoutMs} onChange={(event) => setForm((current) => ({ ...current, timeoutMs: Number(event.target.value) || 6000 }))} />
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" variant="primary" disabled={pending}>
              {editing ? "Save provider" : "Add provider"}
            </Button>
            {editing ? (
              <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
