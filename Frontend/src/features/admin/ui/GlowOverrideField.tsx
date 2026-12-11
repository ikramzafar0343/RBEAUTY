"use client";

import { GLOW_MODES, type GlowMode } from "@/constants/card-glow";

import { ColorInput } from "./ColorInput";
import { Field, Select } from "./Field";

const MODE_LABELS: Record<GlowMode, string> = {
  default: "Use store default",
  custom: "Custom colour",
  off: "No glow",
};

const GLOW_PRESETS = [
  { label: "Matte black", color: "#111111" },
  { label: "Graphite", color: "#4a4a4a" },
  { label: "Silver", color: "#c8c8c8" },
  { label: "White", color: "#ffffff" },
];

/**
 * Card glow override for one collection or product (F6). The store default is edited in
 * Online store → Theme → Card glow.
 */
export function GlowOverrideField({
  id,
  mode,
  color,
  onChange,
  hint,
  error,
}: {
  id: string;
  mode: GlowMode;
  color: string;
  onChange: (mode: GlowMode, color: string) => void;
  hint?: string | undefined;
  error?: string | undefined;
}) {
  return (
    <Field label="Glow behind photo" htmlFor={id} hint={hint} error={error}>
      <div className="flex flex-col gap-2">
        <Select id={id} value={mode} onChange={(event) => {
            const next = event.target.value as GlowMode;
            onChange(next, next === "custom" && !color ? "#111111" : color);
          }}>
          {GLOW_MODES.map((option) => (
            <option key={option} value={option}>
              {MODE_LABELS[option]}
            </option>
          ))}
        </Select>
        {mode === "custom" ? (
          <ColorInput
            id={`${id}-color`}
            value={color}
            onChange={(next) => onChange("custom", next)}
            presets={GLOW_PRESETS}
            invalid={Boolean(error)}
          />
        ) : null}
      </div>
    </Field>
  );
}
