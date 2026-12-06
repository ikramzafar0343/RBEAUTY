"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useId } from "react";

import { CATEGORY_LABELS, getCategoryPath } from "@/constants/catalog";
import {
  HERO_BACKDROP_MODES,
  PRODUCT_CARD_COATS,
  SHOP_CATEGORY_ICONS,
  type HeroBackdropMode,
  type StorefrontShopCategory,
} from "@/constants/storefront";
import { Button } from "@/features/admin/ui/Button";
import { Field, Select } from "@/features/admin/ui/Field";
import { Switch } from "@/features/admin/ui/Switch";
import { cn } from "@/lib/cn";

import { HeroVideoField } from "../fields/HeroVideoField";
import { MediaField } from "../fields/MediaField";
import { ColorField, ItemPanel, SettingsGroup, TextAreaField, TextField } from "../fields/TextFields";
import { moveItem, replaceAt, type SectionEditorProps } from "../model/editorState";
import { isVideoSrc, syncMegaCardsWithCategory } from "../model/finalize";

const BACKDROP_MODE_LABELS: Record<HeroBackdropMode, string> = {
  color: "Solid colour",
  image: "Image",
  video: "Video",
};

const MAX_SHOP_CATEGORIES = 12;

function categoryLinkOptions(collections: readonly { slug: string; label: string }[]) {
  const fromDb = collections.map((item) => ({
    label: item.label || CATEGORY_LABELS[item.slug] || item.slug,
    href: getCategoryPath(item.slug),
  }));
  const hrefs = new Set(fromDb.map((item) => item.href));
  return [
    { label: "Shop all", href: "/collections/all" },
    ...(!hrefs.has("/collections/new")
      ? [{ label: CATEGORY_LABELS.new ?? "New Arrivals", href: "/collections/new" }]
      : []),
    ...fromDb,
  ];
}

function createCategory(index: number): StorefrontShopCategory {
  const tone = PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] ?? "#d0d5d2";
  return {
    id: `category-${Date.now().toString(36)}`,
    title: "New category",
    description: "",
    href: "/collections/all",
    image: "",
    alt: "New category",
    icon: SHOP_CATEGORY_ICONS[index % SHOP_CATEGORY_ICONS.length] ?? "leather",
    color: tone,
    hidden: false,
  };
}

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
      <SettingsGroup
        title="Stage backdrop"
        description="Full-bleed layer behind the wordmark and cut-out. Pick a solid colour, a cover image, or a looping video."
      >
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backdrop type">
          {HERO_BACKDROP_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={cn(
                "h-8 rounded-[8px] border px-3 text-[13px] font-medium transition-colors",
                content.heroBackdropMode === mode
                  ? "border-(--a-primary) bg-(--a-primary) text-white"
                  : "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg) hover:bg-(--a-hover)",
              )}
              aria-pressed={content.heroBackdropMode === mode}
              onClick={() => {
                setContent("heroBackdropMode", mode);
                if (mode === "color") {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "image" && content.heroBackdropSrc && isVideoSrc(content.heroBackdropSrc)) {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "video" && content.heroBackdropSrc && !isVideoSrc(content.heroBackdropSrc)) {
                  setContent("heroBackdropSrc", "");
                  setContent("heroBackdropPosterSrc", "");
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                } else if (mode === "image") {
                  if (content.heroBackdropMobileSrc && isVideoSrc(content.heroBackdropMobileSrc)) {
                    setContent("heroBackdropMobileSrc", "");
                    setContent("heroBackdropMobilePosterSrc", "");
                  } else {
                    setContent("heroBackdropMobilePosterSrc", "");
                  }
                } else if (mode === "video") {
                  if (content.heroBackdropMobileSrc && !isVideoSrc(content.heroBackdropMobileSrc)) {
                    setContent("heroBackdropMobileSrc", "");
                    setContent("heroBackdropMobilePosterSrc", "");
                  }
                }
              }}
            >
              {BACKDROP_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
        <ColorField
          label={content.heroBackdropMode === "color" ? "Stage colour" : "Fallback colour"}
          value={content.heroStageColor}
          presets={BACKDROP_PRESETS}
          onChange={(value) => setContent("heroStageColor", value)}
          hint={
            content.heroBackdropMode === "color"
              ? "Solid fill for the whole hero stage."
              : "Shows while the image or video loads, and if media fails."
          }
        />
        {content.heroBackdropMode === "image" ? (
          <>
            <MediaField
              label="Backdrop image"
              hint="Full-bleed cover photo. Use a wide landscape shot for best results."
              value={content.heroBackdropSrc}
              onChange={(src) => {
                setContent("heroBackdropSrc", src);
                setContent("heroBackdropPosterSrc", "");
                if (src) {
                  setContent("heroBackdropMode", "image");
                } else {
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
              showCutoutToggle={false}
            />
            <MediaField
              label="Mobile backdrop image"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.heroBackdropMobileSrc}
              onChange={(src) => {
                setContent("heroBackdropMobileSrc", src);
                setContent("heroBackdropMobilePosterSrc", "");
              }}
              fit="cover"
              showCutoutToggle={false}
            />
          </>
        ) : null}
        {content.heroBackdropMode === "video" ? (
          <>
            <MediaField
              label="Backdrop video"
              hint="Muted looping cover video (MP4, MOV or WEBM). Kept as-is — no cut-out."
              value={content.heroBackdropSrc}
              poster={content.heroBackdropPosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("heroBackdropSrc", src);
                setContent("heroBackdropPosterSrc", poster);
                if (src) {
                  setContent("heroBackdropMode", "video");
                } else {
                  setContent("heroBackdropMobileSrc", "");
                  setContent("heroBackdropMobilePosterSrc", "");
                }
              }}
              fit="cover"
            />
            <MediaField
              label="Mobile backdrop video"
              hint="Optional. Phones (≤767px). Left empty, desktop media is used."
              value={content.heroBackdropMobileSrc}
              poster={content.heroBackdropMobilePosterSrc}
              allowVideo
              videoOnly
              showCutoutToggle={false}
              onChange={(src, poster) => {
                setContent("heroBackdropMobileSrc", src);
                setContent("heroBackdropMobilePosterSrc", poster);
              }}
              fit="cover"
            />
          </>
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Subject">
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

export function CategorySettings({ document, setContent, collectionOptions }: SectionEditorProps) {
  const categories = document.content.shopCategories;
  const linkOptions = categoryLinkOptions(collectionOptions);
  const knownHrefs = new Set(linkOptions.map((option) => option.href));

  return (
    <SettingsGroup description="Add, remove, reorder, or hide the shop-by-category tiles under the hero.">
      <div className="flex flex-col gap-2.5">
        {categories.map((category, index) => (
          <ItemPanel
            key={category.id}
            title={category.title || category.id}
            defaultOpen={index === 0}
            meta={category.hidden ? <span className="text-[12px] text-(--a-fg-3)">Hidden</span> : null}
            actions={
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => setContent("shopCategories", (current) => moveItem(current, index, index - 1))}
                >
                  <ArrowUp aria-hidden="true" />
                  Move up
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === categories.length - 1}
                  onClick={() => setContent("shopCategories", (current) => moveItem(current, index, index + 1))}
                >
                  <ArrowDown aria-hidden="true" />
                  Move down
                </Button>
                <Button
                  variant="dangerGhost"
                  size="sm"
                  disabled={categories.length <= 1}
                  onClick={() => setContent("shopCategories", (current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              </>
            }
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
            <Field label="Links to" htmlFor={`category-href-${category.id}`}>
              <Select
                id={`category-href-${category.id}`}
                value={category.href}
                onChange={(event) =>
                  setContent("shopCategories", (current) => replaceAt(current, index, { href: event.target.value }))
                }
              >
                {!knownHrefs.has(category.href) ? (
                  <option value={category.href}>{category.href}</option>
                ) : null}
                {linkOptions.map((option) => (
                  <option key={option.href} value={option.href}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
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
          </ItemPanel>
        ))}
      </div>
      {categories.length < MAX_SHOP_CATEGORIES ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setContent("shopCategories", (current) => [...current, createCategory(current.length)])
            }
          >
            <Plus aria-hidden="true" />
            Add category
          </Button>
        </div>
      ) : null}
    </SettingsGroup>
  );
}

const MAX_BEST_SELLERS = 8;

function slotColor(colors: readonly string[], index: number): string {
  return colors[index] ?? PRODUCT_CARD_COATS[index % PRODUCT_CARD_COATS.length] ?? "#d0d5d2";
}

export function BestSellerSettings({ document, setContent, productOptions }: SectionEditorProps) {
  const skus = document.content.bestSellerSkus;
  const colors = document.content.bestSellerColors;
  const known = new Set(productOptions.map((option) => option.sku.toUpperCase()));
  const slots = Math.max(skus.length, 1);

  return (
    <SettingsGroup description="Homepage Customer favorites now uses products marked Best seller (up to 3 newest). Optional SKUs here still tint card colours by slot; they are not required for a product to appear on home.">
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: slots }, (_, index) => {
          const sku = skus[index] ?? "";
          const label =
            productOptions.find((option) => option.sku.toUpperCase() === sku.toUpperCase())?.title ||
            sku ||
            `Product ${index + 1}`;
          return (
            <ItemPanel
              key={`best-seller-${index}-${sku || "empty"}`}
              title={label}
              defaultOpen={index === 0}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index === 0 || skus.length === 0}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => moveItem(current, index, index - 1));
                      setContent("bestSellerColors", (current) => moveItem(current, index, index - 1));
                    }}
                  >
                    <ArrowUp aria-hidden="true" />
                    Move up
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={index >= skus.length - 1}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => moveItem(current, index, index + 1));
                      setContent("bestSellerColors", (current) => moveItem(current, index, index + 1));
                    }}
                  >
                    <ArrowDown aria-hidden="true" />
                    Move down
                  </Button>
                  <Button
                    variant="dangerGhost"
                    size="sm"
                    disabled={skus.length === 0}
                    onClick={() => {
                      setContent("bestSellerSkus", (current) => current.filter((_, i) => i !== index));
                      setContent("bestSellerColors", (current) => current.filter((_, i) => i !== index));
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete
                  </Button>
                </>
              }
            >
              <Field label="Product" htmlFor={`best-seller-${index}`}>
                <Select
                  id={`best-seller-${index}`}
                  value={sku}
                  onChange={(event) =>
                    setContent("bestSellerSkus", (current) => {
                      const next = current.length > 0 ? [...current] : [""];
                      while (next.length <= index) {
                        next.push("");
                      }
                      next[index] = event.target.value;
                      return next;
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
                value={slotColor(colors, index)}
                presets={BACKDROP_PRESETS}
                onChange={(color) =>
                  setContent("bestSellerColors", (current) => {
                    const next = Array.from({ length: Math.max(current.length, skus.length, index + 1) }, (_, i) =>
                      slotColor(current, i),
                    );
                    next[index] = color;
                    return next;
                  })
                }
              />
            </ItemPanel>
          );
        })}
      </div>
      {skus.length < MAX_BEST_SELLERS ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setContent("bestSellerSkus", (current) => [...current, ""]);
              setContent("bestSellerColors", (current) => [
                ...current,
                PRODUCT_CARD_COATS[current.length % PRODUCT_CARD_COATS.length] ?? "#d0d5d2",
              ]);
            }}
          >
            <Plus aria-hidden="true" />
            Add product
          </Button>
        </div>
      ) : null}
    </SettingsGroup>
  );
}
