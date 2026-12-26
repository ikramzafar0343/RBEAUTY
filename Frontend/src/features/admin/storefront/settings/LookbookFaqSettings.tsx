"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useId } from "react";

import { supportPhoneProblem } from "@/constants/site";
import type { StorefrontRiderGalleryTone } from "@/constants/storefront";
import { Button } from "@/features/admin/ui/Button";
import { Field, Select } from "@/features/admin/ui/Field";

import { MediaField } from "../fields/MediaField";
import { ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { replaceAt, type SectionEditorProps } from "../model/editorState";

const TONES: ReadonlyArray<{ value: StorefrontRiderGalleryTone; label: string }> = [
  { value: "photo", label: "Photo (no tint)" },
  { value: "warm", label: "Warm tint" },
  { value: "mint", label: "Cool tint" },
];
const MAX_FAQ = 5;

function ToneSelect({ value, onChange }: { value: StorefrontRiderGalleryTone; onChange: (tone: StorefrontRiderGalleryTone) => void }) {
  const id = useId();
  return (
    <Field label="Card style" htmlFor={id}>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(TONES.find((tone) => tone.value === event.target.value)?.value ?? "photo")}
      >
        {TONES.map((tone) => (
          <option key={tone.value} value={tone.value}>
            {tone.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function LookbookSettings({ document, setContent }: SectionEditorProps) {
  const gallery = document.content.riderGallery;
  const set = (patch: Partial<typeof gallery>) => setContent("riderGallery", (current) => ({ ...current, ...patch }));
  const setItem = (index: number, patch: Partial<(typeof gallery.items)[number]>) =>
    setContent("riderGallery", (current) => ({ ...current, items: replaceAt(current.items, index, patch) }));
  return (
    <>
      <SettingsGroup title="Text">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Title" value={gallery.title} maxLength={60} onChange={(title) => set({ title })} />
          <TextField label="Title accent" value={gallery.titleMark} maxLength={40} onChange={(titleMark) => set({ titleMark })} />
        </div>
        <TextAreaField label="Lead" value={gallery.lead} rows={3} maxLength={400} onChange={(lead) => set({ lead })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Button label" value={gallery.ctaLabel} maxLength={40} onChange={(ctaLabel) => set({ ctaLabel })} />
          <TextField label="Button link" value={gallery.ctaHref} maxLength={200} onChange={(ctaHref) => set({ ctaHref })} />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Gallery" description="Photos or short videos (a cover frame is made for videos automatically).">
        <div className="flex flex-col gap-2.5">
          {gallery.items.map((item, index) => (
            <ItemPanel key={item.id} title={item.label || `Look ${index + 1}`}>
              <MediaField
                label="Photo or video"
                hint="Removing it restores the stock look."
                value={item.src}
                poster={item.poster}
                allowVideo
                aspect="aspect-[3/4]"
                onChange={(src, poster) => setItem(index, { src, poster })}
              />
              <TextField label="Label" value={item.label} maxLength={60} onChange={(label) => setItem(index, { label })} />
              <TextField label="Alt text" value={item.alt} maxLength={160} onChange={(alt) => setItem(index, { alt })} />
              <TextField label="Link" value={item.href} maxLength={200} onChange={(href) => setItem(index, { href })} />
              <ToneSelect value={item.tone} onChange={(tone) => setItem(index, { tone })} />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
    </>
  );
}

function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) {
    next.splice(to, 0, item);
  }
  return next;
}

export function FaqSettings({ document, setContent }: SectionEditorProps) {
  const items = document.content.faqItems;
  return (
    <>
      <SettingsGroup title="Questions" description="Rows without both a question and an answer are skipped when saving.">
        <div className="flex flex-col gap-2.5">
          {items.map((item, index) => (
            <ItemPanel
              key={item.id}
              title={item.question || `Question ${index + 1}`}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => setContent("faqItems", (current) => moveItem(current, index, index - 1))}
                  >
                    <ArrowUp aria-hidden="true" />
                    Move up
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === items.length - 1}
                    onClick={() => setContent("faqItems", (current) => moveItem(current, index, index + 1))}
                  >
                    <ArrowDown aria-hidden="true" />
                    Move down
                  </Button>
                  <Button
                    variant="dangerGhost"
                    size="sm"
                    onClick={() => setContent("faqItems", (current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete
                  </Button>
                </>
              }
            >
              <TextField
                label="Question"
                value={item.question}
                maxLength={200}
                onChange={(question) => setContent("faqItems", (current) => replaceAt(current, index, { question }))}
              />
              <TextAreaField
                label="Answer"
                value={item.answer}
                rows={4}
                onChange={(answer) => setContent("faqItems", (current) => replaceAt(current, index, { answer }))}
              />
            </ItemPanel>
          ))}
        </div>
        {items.length < MAX_FAQ ? (
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setContent("faqItems", (current) => [
                  ...current,
                  { id: `faq-${Date.now().toString(36)}`, question: "", answer: "" },
                ])
              }
            >
              <Plus aria-hidden="true" />
              Add question
            </Button>
          </div>
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Photo">
        <MediaField
          label="FAQ photo"
          value={document.content.faqImage}
          onChange={(src) => setContent("faqImage", src)}
          aspect="aspect-[4/5]"
        />
        <TextField
          label="Alt text"
          value={document.content.faqImageAlt}
          onChange={(value) => setContent("faqImageAlt", value)}
        />
      </SettingsGroup>
    </>
  );
}

export function ClosingSettings(_props: SectionEditorProps) {
  return (
    <SettingsGroup description="Closing banner uses the brand colour with title and CTA — no photo.">
      <p className="text-sm text-(--a-fg-3)">Photo upload removed. The banner renders as a solid dark panel.</p>
    </SettingsGroup>
  );
}

export function FooterSettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Footer statement">
        <TextAreaField label="Opening" value={content.footerStatementLead} rows={2} onChange={(v) => setContent("footerStatementLead", v)} />
        <TextAreaField label="Closing" value={content.footerStatementEnd} rows={2} onChange={(v) => setContent("footerStatementEnd", v)} />
      </SettingsGroup>
      <SettingsGroup title="Contact & social">
        <TextField
          label="WhatsApp / shop phone"
          type="tel"
          value={content.supportPhone}
          onChange={(v) => setContent("supportPhone", v)}
          error={supportPhoneProblem(content.supportPhone) ?? undefined}
          hint="Shown on the contact page, footer and order page. Include the country code; leave it empty to hide the phone and WhatsApp."
        />
        <TextAreaField
          label="Store address"
          value={content.supportAddress}
          onChange={(v) => setContent("supportAddress", v)}
          hint="Optional. Shown on the contact page and footer; leave empty to hide it."
        />
        <TextField label="Instagram URL" type="url" value={content.socialInstagram} onChange={(v) => setContent("socialInstagram", v)} />
        <TextField label="Facebook URL" type="url" value={content.socialFacebook} onChange={(v) => setContent("socialFacebook", v)} />
        <TextField label="Pinterest URL" type="url" value={content.socialPinterest} onChange={(v) => setContent("socialPinterest", v)} />
      </SettingsGroup>
    </>
  );
}
