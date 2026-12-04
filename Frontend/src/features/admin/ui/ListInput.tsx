"use client";

import { Plus, X } from "lucide-react";

import { Button } from "./Button";

/** Editable list of short text lines (highlights, bullet points). */
export function ListInput({
  id,
  values,
  onChange,
  addLabel,
  placeholder,
  max = 20,
  maxLength = 300,
}: {
  id: string;
  values: readonly string[];
  onChange: (values: string[]) => void;
  addLabel: string;
  placeholder?: string | undefined;
  max?: number | undefined;
  maxLength?: number | undefined;
}) {
  return (
    <div className="flex flex-col gap-2">
      {values.map((value, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            id={index === 0 ? id : undefined}
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            aria-label={`${addLabel.replace(/^Add /, "")} ${index + 1}`}
            onChange={(event) => onChange(values.map((item, i) => (i === index ? event.target.value : item)))}
            className="h-9 w-full min-w-0 rounded-[9px] border border-(--a-border-strong) bg-(--a-surface) px-3 text-[14px] placeholder:text-(--a-fg-3) focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none"
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove line ${index + 1}`}
            onClick={() => onChange(values.filter((_, i) => i !== index))}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
      {values.length < max ? (
        <div>
          <Button variant="ghost" size="sm" onClick={() => onChange([...values, ""])}>
            <Plus aria-hidden="true" />
            {addLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
