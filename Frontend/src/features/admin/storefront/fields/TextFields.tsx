"use client";

import { type ReactNode,useId } from "react";

import { ColorInput, type ColorPreset } from "@/features/admin/ui/ColorInput";
import { Field, Input, Textarea } from "@/features/admin/ui/Field";

/** Titled block of related settings inside the right-hand panel. */
export function SettingsGroup({
  title,
  description,
  children,
}: {
  title?: string | undefined;
  description?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-b border-(--a-border) px-5 py-5 last:border-b-0">
      {title ? (
        <header>
          <h3 className="text-[13px] font-semibold tracking-[0.04em] text-(--a-fg-2) uppercase">{title}</h3>
          {description ? <p className="mt-1 text-[12.5px] text-(--a-fg-3)">{description}</p> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  maxLength = 300,
  type = "text",
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode | undefined;
  placeholder?: string | undefined;
  maxLength?: number | undefined;
  type?: "text" | "url" | "tel" | undefined;
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  hint,
  rows = 3,
  maxLength = 2_000,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode | undefined;
  rows?: number | undefined;
  maxLength?: number | undefined;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Textarea
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-0"
      />
    </Field>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  hint,
  presets,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode | undefined;
  presets?: readonly ColorPreset[] | undefined;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <ColorInput id={id} value={value} onChange={onChange} presets={presets} />
    </Field>
  );
}

/** Collapsible item inside a repeated list (category tile, FAQ, menu card…). */
export function ItemPanel({
  title,
  meta,
  defaultOpen = false,
  actions,
  children,
}: {
  title: string;
  meta?: ReactNode | undefined;
  defaultOpen?: boolean | undefined;
  actions?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-[10px] border border-(--a-border) bg-(--a-surface) open:shadow-(--a-shadow-card)"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[10px] px-3.5 py-2.5 text-[13.5px] font-medium hover:bg-(--a-hover) [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-(--a-fg-3) transition-transform group-open:rotate-90">
          ›
        </span>
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {meta}
      </summary>
      <div className="flex flex-col gap-4 border-t border-(--a-border) px-3.5 py-4">
        {children}
        {actions ? <div className="flex flex-wrap justify-end gap-2">{actions}</div> : null}
      </div>
    </details>
  );
}
