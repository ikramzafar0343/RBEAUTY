"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";

const HEX = /^#[0-9A-Fa-f]{6}$/;

export type ColorPreset = { label: string; color: string };

/**
 * Swatch picker + hex text box. Emits only valid `#rrggbb` values (or "" when `allowEmpty`),
 * while letting the user type freely in the text box.
 */
export function ColorInput({
  id,
  value,
  onChange,
  presets,
  allowEmpty = false,
  fallback = "#d0d5d2",
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  presets?: readonly ColorPreset[] | undefined;
  allowEmpty?: boolean | undefined;
  fallback?: string | undefined;
  invalid?: boolean | undefined;
}) {
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    // Parent changed the colour (preset, reset): show it in the text box.
    setSynced(value);
    setText(value);
  }
  const swatch = HEX.test(value) ? value.toLowerCase() : fallback;

  const commitText = (next: string) => {
    setText(next);
    const trimmed = next.trim();
    if (HEX.test(trimmed)) {
      onChange(trimmed.toLowerCase());
    } else if (allowEmpty && trimmed === "") {
      onChange("");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {presets && presets.length > 0 ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset colours">
          {presets.map((preset) => {
            const selected = value.toLowerCase() === preset.color.toLowerCase();
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(preset.color.toLowerCase())}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] transition-colors",
                  selected
                    ? "border-(--a-primary) bg-(--a-primary-soft) font-medium text-(--a-primary)"
                    : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg-2) hover:bg-(--a-hover)",
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-3.5 rounded-full border border-black/10"
                  style={{ background: preset.color }}
                />
                {preset.label}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <label
          className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-[9px] border border-(--a-border-strong) shadow-[inset_0_0_0_2px_#fff]"
          style={{ background: swatch }}
        >
          <span className="sr-only">Pick colour</span>
          <input
            type="color"
            value={swatch}
            onChange={(event) => onChange(event.target.value.toLowerCase())}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <input
          id={id}
          value={text}
          onChange={(event) => commitText(event.target.value)}
          onBlur={() => setText(value)}
          placeholder={allowEmpty ? "Default" : "#000000"}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={invalid || undefined}
          className="h-9 w-full min-w-0 rounded-[9px] border border-(--a-border-strong) bg-(--a-surface) px-3 font-mono text-[13px] uppercase focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none aria-[invalid=true]:border-(--a-danger)"
        />
      </div>
    </div>
  );
}
