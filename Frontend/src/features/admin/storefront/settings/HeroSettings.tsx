"use client";

import { useId } from "react";

import { PRODUCT_CARD_COATS, SHOP_CATEGORY_ICONS } from "@/constants/storefront";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";

import { HeroVideoField } from "../fields/HeroVideoField";
import { MediaField } from "../fields/MediaField";
import { ColorField, ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { replaceAt, type SectionEditorProps } from "../model/editorState";
import { syncMegaCardsWithCategory } from "../model/finalize";

const BACKDROP_PRESETS = [
  { label: "Silver", color: PRODUCT_CARD_COATS[0] ?? "#d0d5d2" },
  { label: "Taupe", color: PRODUCT_CARD_COATS[1] ?? "#8e8a86" },
  { label: "Cool grey", color: PRODUCT_CARD_COATS[2] ?? "#c5c9cc" },
];

export function HeroSettings({ document, setContent }: SectionEditorProps) {
  const content = document.content;
  return (
    <>
      <SettingsGroup title="Text">
        <TextAreaField
          label="Headline"
          value={content.heroHeadline}
          onChange={(value) => setContent("heroHeadline", value)}
          rows={2}
          maxLength={160}
        />
        <TextAreaField
          label="Supporting line"
          value={content.heroSupport}
          onChange={(value) => setContent("heroSupport", value)}
          rows={3}
          maxLength={400}
        />
      </SettingsGroup>
      <SettingsGroup title="Media">
        <HeroVideoField
          value={{
            src: content.heroVideoSrc,
            mobileSrc: content.heroVideoMobileSrc,
            posterSrc: content.heroVideoPosterSrc,
          }}
          stageColor={content.heroStageColor}
          onChange={(video) => {
            setContent("heroVideoSrc", video.src);
            setContent("heroVideoMobileSrc", video.mobileSrc);
            setContent("heroVideoPosterSrc", video.posterSrc);
          }}
        />
        <MediaField
          label="Hero product image"
          hint="Shown when there is no hero video, and while the video loads on slow connections."
          value={content.heroProductSrc}
          onChange={(src) => setContent("heroProductSrc", src)}
          fit="contain"
          defaultCutout
        />
        <TextField
          label="Image description (alt text)"
          value={content.heroProductAlt}
          onChange={(value) => setContent("heroProductAlt", value)}
          hint="Left empty, the headline is used."
        />
        <ColorField
          label="Stage colour"
          value={content.heroStageColor}
          onChange={(value) => setContent("heroStageColor", value)}
          hint="Backdrop behind the hero video or product."
        />
      </SettingsGroup>
    </>
  );
}

function IconSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field label="Icon" htmlFor={id}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {SHOP_CATEGORY_ICONS.map((icon) => (
          <option key={icon} value={icon}>
            {icon.charAt(0).toUpperCase() + icon.slice(1)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function CategorySettings({ document, setContent }: SectionEditorProps) {
  const categories = document.content.shopCategories;
  return (
    <SettingsGroup description="The set of tiles is fixed; you can rename them, change photos and colours, or hide a tile.">
      <div className="flex flex-col gap-2.5">
        {categories.map((category, index) => (
          <ItemPanel
            key={category.id}
            title={category.title || category.id}
            defaultOpen={index === 0}
            meta={category.hidden ? <span className="text-[12px] text-(--a-fg-3)">Hidden</span> : null}
          >
            <Switch
              id={`category-visible-${category.id}`}
              checked={!category.hidden}
              onCheckedChange={(visible) =>
                setContent("shopCategories", (current) => replaceAt(current, index, { hidden: !visible }))
              }
              label="Show on homepage"
            />
            <TextField
              label="Title"
              value={category.title}
              maxLength={60}
              onChange={(title) => setContent("shopCategories", (current) => replaceAt(current, index, { title }))}
            />
            <TextAreaField
              label="Description"
              value={category.description}
              rows={2}
              maxLength={240}
              onChange={(description) =>
                setContent("shopCategories", (current) => replaceAt(current, index, { description }))
              }
            />
            <MediaField
              label="Tile image"
              hint="Cleared tiles fall back to the stock photo. Mega-menu cards that used the old photo update too."
              value={category.image}
              fit="contain"
              defaultCutout
              onChange={(image) => {
                setContent("megaMenus", syncMegaCardsWithCategory(document.content, category.href, category.image, image));
                setContent("shopCategories", (current) => replaceAt(current, index, { image }));
              }}
            />
            <ColorField
              label="Backdrop"
              value={category.color}
              presets={BACKDROP_PRESETS}
              onChange={(color) => setContent("shopCategories", (current) => replaceAt(current, index, { color }))}
            />
            <IconSelect
              value={category.icon}
              onChange={(icon) => setContent("shopCategories", (current) => replaceAt(current, index, { icon }))}
            />
            <p className="text-[12.5px] text-(--a-fg-3)">Links to {category.href}</p>
          </ItemPanel>
        ))}
      </div>
    </SettingsGroup>
  );
}

export function BestSellerSettings({ document, setContent, productOptions }: SectionEditorProps) {
  const skus = document.content.bestSellerSkus;
  const colors = document.content.bestSellerColors;
  const known = new Set(productOptions.map((option) => option.sku.toUpperCase()));
  return (
    <SettingsGroup description="Pick the three products shown on the homepage, and the colour behind each card.">
      {[0, 1, 2].map((slot) => {
        const sku = skus[slot] ?? "";
        return (
          <div key={slot} className="flex flex-col gap-3 rounded-[10px] border border-(--a-border) p-3.5">
            <Field label={`Product ${slot + 1}`} htmlFor={`best-seller-${slot}`}>
              <Select
                id={`best-seller-${slot}`}
                value={sku}
                onChange={(event) =>
                  setContent("bestSellerSkus", (current) => {
                    const next = [0, 1, 2].map((i) => current[i] ?? "");
                    next[slot] = event.target.value;
                    return next.filter(Boolean);
                  })
                }
              >
                <option value="">Choose a product…</option>
                {sku && !known.has(sku.toUpperCase()) ? <option value={sku}>{sku} (not found)</option> : null}
                {productOptions.map((option) => (
                  <option key={option.sku} value={option.sku}>
                    {option.title} · {option.sku}
                  </option>
                ))}
              </Select>
            </Field>
            <ColorField
              label="Card colour"
              value={colors[slot] ?? PRODUCT_CARD_COATS[slot] ?? "#d0d5d2"}
              presets={BACKDROP_PRESETS}
              onChange={(color) =>
                setContent("bestSellerColors", (current) => {
                  const next = [0, 1, 2].map((i) => current[i] ?? PRODUCT_CARD_COATS[i] ?? "#d0d5d2");
                  next[slot] = color;
                  return next;
                })
              }
            />
          </div>
        );
      })}
    </SettingsGroup>
  );
}
