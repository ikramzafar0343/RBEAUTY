"use client";

import { useId } from "react";

import { Field, Select } from "@/features/admin/ui/Field";

import { MediaField } from "../fields/MediaField";
import { ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { replaceAt, type SectionEditorProps } from "../model/editorState";

const FEATURE_ICONS = [
  { value: "stitch", label: "Stitch" },
  { value: "leather", label: "Fabric" },
  { value: "shield", label: "Shield" },
  { value: "truck", label: "Delivery" },
];

export function WhyRbeautySettings({ document, setContent }: SectionEditorProps) {
  const features = document.content.features;
  return (
    <>
      <SettingsGroup title="Reasons to shop" description="Four short points with an icon each.">
        <div className="flex flex-col gap-2.5">
          {features.map((feature, index) => (
            <ItemPanel key={index} title={feature.title || `Point ${index + 1}`} defaultOpen={index === 0}>
              <TextField
                label="Title"
                value={feature.title}
                maxLength={60}
                onChange={(title) => setContent("features", (current) => replaceAt(current, index, { title }))}
              />
              <TextAreaField
                label="Description"
                value={feature.description}
                rows={2}
                maxLength={240}
                onChange={(description) =>
                  setContent("features", (current) => replaceAt(current, index, { description }))
                }
              />
              <FeatureIconSelect
                value={feature.icon}
                onChange={(icon) => setContent("features", (current) => replaceAt(current, index, { icon }))}
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
      <SettingsGroup title="Highlights photo">
        <MediaField
          label="Photo"
          value={document.content.productHighlightsImage}
          onChange={(src) => setContent("productHighlightsImage", src)}
          aspect="aspect-[4/5]"
        />
      </SettingsGroup>
    </>
  );
}

function FeatureIconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field label="Icon" htmlFor={id}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {FEATURE_ICONS.map((icon) => (
          <option key={icon.value} value={icon.value}>
            {icon.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function CustomiseSettings({ document, setContent }: SectionEditorProps) {
  const band = document.content.customTack;
  const set = (patch: Partial<typeof band>) => setContent("customTack", (current) => ({ ...current, ...patch }));
  return (
    <>
      <SettingsGroup title="Text">
        <TextField label="Title" value={band.title} maxLength={80} onChange={(title) => set({ title })} />
        <TextField
          label="Title accent"
          value={band.titleAccent}
          maxLength={80}
          hint="Second line, set in the accent style."
          onChange={(titleAccent) => set({ titleAccent })}
        />
        <TextAreaField label="Lead" value={band.lead} rows={3} maxLength={400} onChange={(lead) => set({ lead })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Button label" value={band.ctaLabel} maxLength={40} onChange={(ctaLabel) => set({ ctaLabel })} />
          <TextField label="Button link" value={band.ctaHref} maxLength={200} onChange={(ctaHref) => set({ ctaHref })} />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Photo">
        <MediaField
          label="Band photo"
          hint="Removing it restores the stock photo."
          value={band.image}
          onChange={(image) => set({ image })}
          aspect="aspect-[4/5]"
        />
      </SettingsGroup>
      <SettingsGroup title="Options">
        <div className="flex flex-col gap-2.5">
          {band.options.map((option, index) => (
            <ItemPanel key={option.id} title={option.title || `Option ${index + 1}`}>
              <TextField
                label="Title"
                value={option.title}
                maxLength={60}
                onChange={(title) => set({ options: replaceAt(band.options, index, { title }) })}
              />
              <TextAreaField
                label="Description"
                value={option.description}
                rows={2}
                maxLength={240}
                onChange={(description) => set({ options: replaceAt(band.options, index, { description }) })}
              />
              <TextField
                label="Link"
                value={option.href}
                maxLength={200}
                onChange={(href) => set({ options: replaceAt(band.options, index, { href }) })}
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
    </>
  );
}

export function BrandStorySettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Statement" description="Read as one sentence across three lines.">
        <TextAreaField label="Opening" value={content.brandStoryLead} rows={2} onChange={(v) => setContent("brandStoryLead", v)} />
        <TextAreaField label="Middle" value={content.brandStoryMid} rows={2} onChange={(v) => setContent("brandStoryMid", v)} />
        <TextAreaField label="Closing" value={content.brandStoryEnd} rows={2} onChange={(v) => setContent("brandStoryEnd", v)} />
      </SettingsGroup>
      <SettingsGroup title="Photos">
        <MediaField
          label="Main photo"
          value={content.brandStoryPrimarySrc}
          onChange={(src) => setContent("brandStoryPrimarySrc", src)}
          aspect="aspect-[4/5]"
        />
        <MediaField
          label="Second photo"
          value={content.brandStorySecondarySrc}
          onChange={(src) => setContent("brandStorySecondarySrc", src)}
          aspect="aspect-[4/5]"
        />
        <MediaField
          label="Portrait"
          value={content.brandStoryPortraitSrc}
          onChange={(src) => setContent("brandStoryPortraitSrc", src)}
          aspect="aspect-[3/4]"
        />
      </SettingsGroup>
    </>
  );
}
