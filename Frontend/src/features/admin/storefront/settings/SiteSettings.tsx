"use client";

import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";

import { DEFAULT_STOREFRONT_THEME, PRODUCT_CARD_COATS, type StorefrontTheme } from "@/constants/storefront";
import { Button } from "@/features/admin/ui/Button";

import { CardGlowFields } from "../fields/CardGlowFields";
import { MediaField } from "../fields/MediaField";
import { ColorField, ItemPanel, SettingsGroup, TextField } from "../fields/TextFields";
import { replaceAt, type SectionEditorProps } from "../model/editorState";

const THEME_FIELDS: ReadonlyArray<{ key: keyof StorefrontTheme; label: string; hint: string }> = [
  { key: "primary", label: "Primary", hint: "Buttons, links and highlights." },
  { key: "bg", label: "Background", hint: "Page background." },
  { key: "secondary", label: "Secondary", hint: "Muted text and borders." },
  { key: "accent", label: "Accent", hint: "Badges and small details." },
  { key: "mint", label: "Cool tint", hint: "Cool panels and lookbook tint." },
  { key: "blush", label: "Warm tint", hint: "Warm panels and lookbook tint." },
];
const MAX_NAV_LINKS = 12;

export function ThemeSettings({ document, setTheme, setContent }: SectionEditorProps) {
  const cardColors = document.content.productCardColors;
  return (
    <>
      <SettingsGroup title="Brand colours">
        {THEME_FIELDS.map((field) => (
          <ColorField
            key={field.key}
            label={field.label}
            hint={field.hint}
            value={document.theme[field.key]}
            presets={[{ label: "Default", color: DEFAULT_STOREFRONT_THEME[field.key] }]}
            onChange={(color) => setTheme({ [field.key]: color })}
          />
        ))}
      </SettingsGroup>
      <SettingsGroup
        title="Product card backdrops"
        description="These three colours rotate behind products on collection, wishlist and related-product grids."
      >
        {[0, 1, 2].map((slot) => (
          <ColorField
            key={slot}
            label={`Backdrop ${slot + 1}`}
            value={cardColors[slot] ?? PRODUCT_CARD_COATS[slot] ?? "#d0d5d2"}
            onChange={(color) =>
              setContent("productCardColors", (current) => {
                const next = [0, 1, 2].map((i) => current[i] ?? PRODUCT_CARD_COATS[i] ?? "#d0d5d2");
                next[slot] = color;
                return next;
              })
            }
          />
        ))}
      </SettingsGroup>
      <SettingsGroup
        title="Card glow"
        description="The soft glow behind photos on collection tiles and product cards. Each collection and product can override it."
      >
        <CardGlowFields value={document.content.cardGlow} onChange={(next) => setContent("cardGlow", next)} />
      </SettingsGroup>
    </>
  );
}

export function NavigationSettings({ document, setContent }: SectionEditorProps) {
  const links = document.content.navLinks;
  const shopMenu = document.content.megaMenus.navShop;
  const setShopMenu = (patch: Partial<typeof shopMenu>) =>
    setContent("megaMenus", (current) => ({ ...current, navShop: { ...current.navShop, ...patch } }));

  return (
    <>
      <SettingsGroup title="Header links" description="Shown in the header and the footer’s Shop column.">
        <div className="flex flex-col gap-2.5">
          {links.map((link, index) => (
            <ItemPanel
              key={link.id}
              title={link.label || `Link ${index + 1}`}
              meta={link.hidden ? <span className="text-[12px] text-(--a-fg-3)">Hidden</span> : null}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setContent("navLinks", (current) => replaceAt(current, index, { hidden: !link.hidden }))
                    }
                  >
                    {link.hidden ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                    {link.hidden ? "Show" : "Hide"}
                  </Button>
                  <Button
                    variant="dangerGhost"
                    size="sm"
                    onClick={() => setContent("navLinks", (current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete
                  </Button>
                </>
              }
            >
              <TextField
                label="Label"
                value={link.label}
                maxLength={40}
                onChange={(label) => setContent("navLinks", (current) => replaceAt(current, index, { label }))}
              />
              <TextField
                label="Path"
                value={link.path}
                maxLength={200}
                hint="A page on this store, starting with /, e.g. /collections/shirts."
                onChange={(path) => setContent("navLinks", (current) => replaceAt(current, index, { path }))}
              />
            </ItemPanel>
          ))}
        </div>
        {links.length < MAX_NAV_LINKS ? (
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setContent("navLinks", (current) => [
                  ...current,
                  { id: `nav-${Date.now().toString(36)}`, label: "New link", path: "/collections/all", hidden: false },
                ])
              }
            >
              <Plus aria-hidden="true" />
              Add link
            </Button>
          </div>
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Shop menu" description="The desktop panel that opens from Shop: a headline and ten cards in one row.">
        <TextField label="Headline" value={shopMenu.headline} maxLength={80} onChange={(headline) => setShopMenu({ headline })} />
        <div className="flex flex-col gap-2.5">
          {shopMenu.cards.map((card, index) => (
            <ItemPanel key={card.id} title={card.label || `Card ${index + 1}`}>
              <MediaField
                label="Image"
                value={card.image}
                fit="cover"
                defaultCutout={false}
                onChange={(image) => setShopMenu({ cards: replaceAt(shopMenu.cards, index, { image }) })}
              />
              <TextField
                label="Label"
                value={card.label}
                maxLength={40}
                onChange={(label) => setShopMenu({ cards: replaceAt(shopMenu.cards, index, { label }) })}
              />
              <TextField
                label="Path"
                value={card.href}
                maxLength={200}
                onChange={(href) => setShopMenu({ cards: replaceAt(shopMenu.cards, index, { href }) })}
              />
            </ItemPanel>
          ))}
        </div>
      </SettingsGroup>
    </>
  );
}
