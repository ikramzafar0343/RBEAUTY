"use client";

import { type CSSProperties, useId } from "react";

import {
  GLOW_SIZES,
  GLOW_STRENGTHS,
  type GlowSize,
  type GlowStrength,
  type StoreCardGlow,
  storeCardGlowCss,
} from "@/constants/card-glow";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";

import { ColorField } from "./TextFields";

const STRENGTH_LABELS: Record<GlowStrength, string> = { subtle: "Subtle", medium: "Medium", strong: "Strong" };
const SIZE_LABELS: Record<GlowSize, string> = { small: "Small", medium: "Medium", large: "Large" };

const GLOW_PRESETS = [
  { label: "Matte black", color: "#111111" },
  { label: "Graphite", color: "#4a4a4a" },
  { label: "Silver", color: "#c8c8c8" },
  { label: "White", color: "#ffffff" },
];

/** Reads the `--card-glow-*` declarations of the store CSS so the preview matches the storefront. */
function previewVars(glow: StoreCardGlow): CSSProperties {
  const declarations = storeCardGlowCss(glow).replace(/^:root\{|\}$/g, "").split(";").filter(Boolean);
  return Object.fromEntries(declarations.map((pair) => pair.split(":") as [string, string])) as CSSProperties;
}

/**
 * Store-wide glow behind card photos (category tiles and product cards). Collections and
 * products can override it in their own editors.
 */
export function CardGlowFields({ value, onChange }: { value: StoreCardGlow; onChange: (next: StoreCardGlow) => void }) {
  const id = useId();
  const patch = (next: Partial<StoreCardGlow>) => onChange({ ...value, ...next });

  return (
    <div className="flex flex-col gap-3.5">
      <Switch
        id={`${id}-enabled`}
        checked={value.enabled}
        onCheckedChange={(enabled) => patch({ enabled })}
        label="Show glow behind card photos"
        description="Collections and products set to “Use store default” follow this."
      />
      {value.enabled ? (
        <>
          <ColorField label="Glow colour" value={value.color} presets={GLOW_PRESETS} onChange={(color) => patch({ color })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Strength" htmlFor={`${id}-strength`}>
              <Select
                id={`${id}-strength`}
                value={value.strength}
                onChange={(event) => patch({ strength: event.target.value as GlowStrength })}
              >
                {GLOW_STRENGTHS.map((option) => (
                  <option key={option} value={option}>
                    {STRENGTH_LABELS[option]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Size" htmlFor={`${id}-size`}>
              <Select id={`${id}-size`} value={value.size} onChange={(event) => patch({ size: event.target.value as GlowSize })}>
                {GLOW_SIZES.map((option) => (
                  <option key={option} value={option}>
                    {SIZE_LABELS[option]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </>
      ) : null}
      <Switch
        id={`${id}-shadow`}
        checked={value.shadow}
        onCheckedChange={(shadow) => patch({ shadow })}
        label="Soft shadow under the product"
      />
      <div
        className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-[10px] border border-(--a-border) bg-[#f4f4f4]"
        style={previewVars(value)}
        aria-label="Glow preview"
        role="img"
      >
        <span
          className="absolute top-1/2 left-1/2 aspect-square rounded-full"
          style={{
            display: "var(--card-glow-display)",
            width: "calc(60% * var(--card-glow-scale))",
            transform: "translate(-50%, -50%)",
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--card-glow-color) var(--card-glow-core), white) 0%, color-mix(in srgb, var(--card-glow-color) var(--card-glow-mid), transparent) 48%, transparent 74%)",
          }}
        />
        <span className="relative h-1/2 w-[18%] rounded-[6px] bg-(--a-fg)" />
      </div>
    </div>
  );
}
