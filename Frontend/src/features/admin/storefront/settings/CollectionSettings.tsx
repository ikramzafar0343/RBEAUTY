"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/features/admin/ui/Button";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";

import { MediaField } from "../fields/MediaField";
import { ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { type ProductOption, replaceAt, type SectionEditorProps } from "../model/editorState";

const COLLECTION_LABELS: Record<string, string> = {
  all: "Shop all",
  new: "New arrivals",
  "clippers-trimmers": "Clippers & Trimmers",
  "shears-scissors": "Shears & Scissors",
  "styling-products": "Styling Products",
  "tools-accessories": "Tools & Accessories",
  "barber-kits": "Barber Kits",
};
const MAX_LOOKS = 40;

const collectionLabel = (key: string) => COLLECTION_LABELS[key] ?? key;

export function CollectionSettings({ document, setContent, previewPath }: SectionEditorProps) {
  const content = document.content;
  const keys = Object.keys(content.collectionImages);
  const [selected, setSelected] = useState(keys[0] ?? "all");
  const selectId = useId();
  const title = content.collectionTitles[selected] ?? { first: "", second: "" };
  const seo = content.collectionSeo[selected] ?? { intro: "", metaTitle: "", metaDescription: "" };

  const setTitle = (patch: Partial<typeof title>) =>
    setContent("collectionTitles", (current) => ({ ...current, [selected]: { ...title, ...current[selected], ...patch } }));
  const setSeo = (patch: Partial<typeof seo>) =>
    setContent("collectionSeo", (current) => ({ ...current, [selected]: { ...seo, ...current[selected], ...patch } }));

  return (
    <>
      <SettingsGroup>
        <Field label="Collection" htmlFor={selectId} hint="The preview switches to the collection you pick.">
          <Select
            id={selectId}
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value);
              previewPath(`/collections/${event.target.value}`);
            }}
          >
            {keys.map((key) => (
              <option key={key} value={key}>
                {collectionLabel(key)}
              </option>
            ))}
          </Select>
        </Field>
      </SettingsGroup>
      <SettingsGroup title="Banner">
        <MediaField
          key={selected}
          label="Banner photo or video"
          hint="Removing it restores the stock banner. Photos fill the arch — background removal stays off."
          value={content.collectionImages[selected] ?? ""}
          poster={content.collectionImagePosters[selected] ?? ""}
          allowVideo
          fit="cover"
          defaultCutout={false}
          aspect="aspect-[16/9]"
          onChange={(src, poster) => {
            setContent("collectionImages", (current) => ({ ...current, [selected]: src }));
            setContent("collectionImagePosters", (current) => ({ ...current, [selected]: poster }));
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Title" value={title.first} maxLength={60} onChange={(first) => setTitle({ first })} />
          <TextField label="Title accent" value={title.second} maxLength={60} onChange={(second) => setTitle({ second })} />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Search engines" description="Left empty, sensible defaults are used.">
        <TextAreaField label="Intro paragraph" value={seo.intro} rows={3} maxLength={600} onChange={(intro) => setSeo({ intro })} />
        <TextField label="Page title" value={seo.metaTitle} maxLength={70} onChange={(metaTitle) => setSeo({ metaTitle })} />
        <TextAreaField
          label="Meta description"
          value={seo.metaDescription}
          rows={2}
          maxLength={160}
          hint={`${seo.metaDescription.length}/160 characters`}
          onChange={(metaDescription) => setSeo({ metaDescription })}
        />
      </SettingsGroup>
    </>
  );
}

function LookProducts({
  selected,
  options,
  onChange,
}: {
  selected: readonly string[];
  options: readonly ProductOption[];
  onChange: (ids: string[]) => void;
}) {
  const known = new Set(options.map((option) => option.id));
  const missing = selected.filter((id) => !known.has(id));
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] font-medium">Products in this look</legend>
      {options.length === 0 ? (
        <p className="text-[12.5px] text-(--a-fg-3)">Publish products first; they appear here to pick from.</p>
      ) : (
        <div className="max-h-56 overflow-y-auto rounded-[8px] border border-(--a-border)">
          {options.map((option) => (
            <label
              key={option.id}
              className="flex cursor-pointer items-center gap-2.5 border-b border-(--a-border) px-3 py-2 text-[13px] last:border-b-0 hover:bg-(--a-hover)"
            >
              <input
                type="checkbox"
                className="size-4 accent-(--a-primary)"
                checked={selected.includes(option.id)}
                onChange={(event) =>
                  onChange(
                    event.target.checked ? [...selected, option.id] : selected.filter((id) => id !== option.id),
                  )
                }
              />
              <span className="min-w-0 flex-1 truncate">{option.title}</span>
              <span className="text-[12px] text-(--a-fg-3)">{option.sku}</span>
            </label>
          ))}
        </div>
      )}
      {missing.length > 0 ? (
        <p className="text-[12.5px] text-(--a-warning)">
          {missing.length} product{missing.length === 1 ? " is" : "s are"} no longer published and will be skipped.{" "}
          <button type="button" className="underline" onClick={() => onChange(selected.filter((id) => known.has(id)))}>
            Remove
          </button>
        </p>
      ) : null}
    </fieldset>
  );
}

export function MatchingLooksSettings({ document, setContent, productOptions }: SectionEditorProps) {
  const looks = document.content.matchingLooks;
  return (
    <SettingsGroup
      title="Looks"
      description="Curated looks shown on Barber Kits. Only published looks with a title appear on the store."
    >
      {looks.length === 0 ? (
        <p className="rounded-[10px] border border-dashed border-(--a-border-strong) px-4 py-6 text-center text-[13px] text-(--a-fg-2)">
          No looks yet. Add one to feature a complete outfit.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {looks.map((look, index) => (
            <ItemPanel
              key={look.id}
              title={look.title || `Look ${index + 1}`}
              meta={look.published ? null : <span className="text-[12px] text-(--a-fg-3)">Draft</span>}
              actions={
                <Button
                  variant="dangerGhost"
                  size="sm"
                  onClick={() => setContent("matchingLooks", (current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden="true" />
                  Delete look
                </Button>
              }
            >
              <Switch
                id={`look-published-${look.id}`}
                checked={look.published}
                label="Published"
                onCheckedChange={(published) =>
                  setContent("matchingLooks", (current) => replaceAt(current, index, { published }))
                }
              />
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="Title"
                  value={look.title}
                  maxLength={80}
                  onChange={(title) => setContent("matchingLooks", (current) => replaceAt(current, index, { title }))}
                />
                <TextField
                  label="URL handle"
                  value={look.slug}
                  maxLength={80}
                  onChange={(slug) => setContent("matchingLooks", (current) => replaceAt(current, index, { slug }))}
                />
              </div>
              <TextAreaField
                label="Description"
                value={look.description}
                rows={2}
                maxLength={400}
                onChange={(description) =>
                  setContent("matchingLooks", (current) => replaceAt(current, index, { description }))
                }
              />
              <MediaField
                label="Cover photo"
                hint="Optional. Without one, the first product’s photo is used."
                value={look.coverSrc}
                aspect="aspect-[4/5]"
                onChange={(coverSrc) => setContent("matchingLooks", (current) => replaceAt(current, index, { coverSrc }))}
              />
              <LookProducts
                selected={look.productIds}
                options={productOptions}
                onChange={(productIds) =>
                  setContent("matchingLooks", (current) => replaceAt(current, index, { productIds }))
                }
              />
            </ItemPanel>
          ))}
        </div>
      )}
      {looks.length < MAX_LOOKS ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setContent("matchingLooks", (current) => [
                ...current,
                {
                  id: `look-${Date.now().toString(36)}`,
                  title: "",
                  slug: `look-${current.length + 1}`,
                  description: "",
                  coverSrc: "",
                  productIds: [],
                  published: false,
                  sortOrder: current.length,
                },
              ])
            }
          >
            <Plus aria-hidden="true" />
            Add look
          </Button>
        </div>
      ) : null}
    </SettingsGroup>
  );
}
