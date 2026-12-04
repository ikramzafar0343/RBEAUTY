import { asAssetSrc, asBool, asBrandText, asHex, asIcon, asPath, asRecord, asStoredText, asText } from "@/constants/storefront/coerce";
import {
  DEFAULT_CUSTOM_TACK,
  DEFAULT_DISCIPLINES_SECTION,
  DEFAULT_MEGA_MENUS,
  DEFAULT_NAV_LINKS,
  DEFAULT_RIDER_GALLERY,
  DEFAULT_SHOP_CATEGORIES,
  DEFAULT_STOREFRONT_CONTENT,
  STALE_NAV_IDS,
} from "@/constants/storefront/defaults";
import { resolveCategoryCardColor } from "@/constants/storefront/palette";
import {
  MEGA_MENU_IDS,
  type MegaMenuId,
  type StorefrontCollectionSeo,
  type StorefrontCustomTack,
  type StorefrontDisciplinesSection,
  type StorefrontMatchingLook,
  type StorefrontMegaMenu,
  type StorefrontNavLink,
  type StorefrontRiderGallery,
  type StorefrontRiderGalleryTone,
  type StorefrontShopCategory,
} from "@/constants/storefront/types";
import { resolvePublicAssetSrc } from "@/lib/public-assets";

/** Normalisers for navigation, mega menus and homepage sections. */
export function asNavLinks(value: unknown): StorefrontNavLink[] {
  if (!Array.isArray(value)) {
    return DEFAULT_NAV_LINKS;
  }
  const links = value.slice(0, 12).map((item, index) => {
    const record = asRecord(item);
    const fallback = DEFAULT_NAV_LINKS[index] ?? { id: `nav-${index + 1}`, label: "Shop", path: "/collections/all", hidden: false };
    const id = asText(record.id, fallback.id);
    let label = asText(record.label, fallback.label);
    if (id === "navPairs" && /\bpairs?\b/i.test(label)) {
      label = fallback.label;
    }
    return {
      id,
      label,
      path: asPath(record.path, fallback.path),
      hidden: asBool(record.hidden),
    };
  }).filter((item) => item.label && item.path);

  if (links.length === 0) {
    return DEFAULT_NAV_LINKS;
  }

  const looksEquestrian = links.some((link) =>
    /\b(saddle|bridle|tack|discipline)\b/i.test(`${link.label} ${link.path}`),
  );
  const hasShop = links.some((link) => link.id === "navShop");
  const isFlatApparel =
    !hasShop &&
    links.some((link) =>
      ["navCoats", "navShirts", "navTrousers", "navShoes", "navPairs", "navNew"].includes(link.id),
    );
  const onlyStale = links.every((link) => STALE_NAV_IDS.has(link.id));
  if (looksEquestrian || isFlatApparel || onlyStale) {
    return DEFAULT_NAV_LINKS;
  }

  return links;
}

export function asMegaMenus(value: unknown): Record<MegaMenuId, StorefrontMegaMenu> {
  const record = asRecord(value);
  const next = { ...DEFAULT_MEGA_MENUS };
  for (const id of MEGA_MENU_IDS) {
    const fallback = DEFAULT_MEGA_MENUS[id];
    const section = asRecord(record[id]);
    const incomingCards = Array.isArray(section.cards) ? section.cards.map((item) => asRecord(item)) : [];
    if (fallback.cards.length === 0 || incomingCards.length === 0) {
      next[id] = fallback;
      continue;
    }
    const merged = {
      headline: asBrandText(section.headline, fallback.headline),
      cards: fallback.cards.map((card, index) => {
        const raw = incomingCards[index] ?? {};
        let label = asStoredText(raw.label, card.label);
        if (
          (/\bpairs?\b/i.test(label) && /matching-pairs/.test(card.href)) ||
          (/^shoes$/i.test(label.trim()) && /\/shoes/.test(card.href)) ||
          (/^shirts$/i.test(label.trim()) && /\/shirts/.test(card.href))
        ) {
          label = card.label;
        }
        return {
          id: asStoredText(raw.id, card.id) || card.id,
          label,
          href: asPath(raw.href, card.href),
          image: resolvePublicAssetSrc(asStoredText(raw.image, card.image) || card.image),
        };
      }),
    };
    const blob = `${merged.headline} ${merged.cards.map((card) => `${card.label} ${card.href}`).join(" ")}`;
    if (/\b(saddle|bridle|halter|tack|discipline|engraved|western-saddles)\b/i.test(blob)) {
      next[id] = fallback;
      continue;
    }
    next[id] = merged;
  }
  return next;
}

/** Menswear storefront: equestrian custom-tack showcase stays permanently disabled. */
export function asCustomTack(value: unknown): StorefrontCustomTack {
  const record = asRecord(value);
  const fallback = DEFAULT_CUSTOM_TACK;
  const incoming = Array.isArray(record.options) ? record.options.map((item) => asRecord(item)) : [];
  const rawBlob = `${asStoredText(record.title, "")} ${asStoredText(record.titleAccent, "")} ${asStoredText(record.lead, "")} ${incoming
    .map((item) => `${asStoredText(item.title, "")} ${asStoredText(item.description, "")}`)
    .join(" ")}`;
  const staleCopy = /\b(saddle|bridle|tack|leather engraving|breast collar|reins|saddle pad|oak\s*&\s*rein|made for your ride)\b/i.test(
    rawBlob,
  );
  if (staleCopy || !asStoredText(record.title, "") || incoming.length === 0) {
    return {
      ...fallback,
      options: fallback.options.map((option) => ({ ...option })),
      image: resolvePublicAssetSrc(fallback.image),
    };
  }
  return {
    title: asBrandText(record.title, fallback.title),
    titleAccent: asBrandText(record.titleAccent, fallback.titleAccent),
    lead: asBrandText(record.lead, fallback.lead),
    image: resolvePublicAssetSrc(asStoredText(record.image, fallback.image) || fallback.image),
    ctaLabel: asStoredText(record.ctaLabel, fallback.ctaLabel) || fallback.ctaLabel,
    ctaHref: asPath(record.ctaHref, fallback.ctaHref),
    options: fallback.options.map((option, index) => {
      const raw = incoming[index] ?? {};
      return {
        id: asStoredText(raw.id, option.id) || option.id,
        title: asBrandText(raw.title, option.title),
        description: asBrandText(raw.description, option.description),
        href: asPath(raw.href, option.href),
      };
    }),
  };
}

/** Menswear storefront: equestrian disciplines section stays permanently disabled. */
export function asDisciplinesSection(_value: unknown): StorefrontDisciplinesSection {
  return {
    ...DEFAULT_DISCIPLINES_SECTION,
    items: [...DEFAULT_DISCIPLINES_SECTION.items],
  };
}

function asRiderTone(value: unknown, fallback: StorefrontRiderGalleryTone): StorefrontRiderGalleryTone {
  const text = String(value ?? "").trim();
  return text === "warm" || text === "mint" || text === "photo" ? text : fallback;
}

export function asRiderGallery(value: unknown): StorefrontRiderGallery {
  const record = asRecord(value);
  const fallback = DEFAULT_RIDER_GALLERY;
  const incoming = Array.isArray(record.items) ? record.items.map((item) => asRecord(item)) : [];
  const rawBlob = `${asStoredText(record.title, "")} ${asStoredText(record.titleMark, "")} ${asStoredText(record.lead, "")}`;
  const staleCopy = /\b(saddle|arena|trail|oak\s*&\s*rein|horse|bridle|tack|rider|seen in the)\b/i.test(rawBlob);
  if (staleCopy || incoming.length === 0) {
    return {
      ...fallback,
      items: fallback.items.map((item) => ({
        ...item,
        src: resolvePublicAssetSrc(item.src),
        poster: resolvePublicAssetSrc(item.poster ?? ""),
      })),
    };
  }
  return {
    title: asBrandText(record.title, fallback.title),
    titleMark: asBrandText(record.titleMark, fallback.titleMark),
    lead: asBrandText(record.lead, fallback.lead),
    ctaLabel: asStoredText(record.ctaLabel, fallback.ctaLabel) || fallback.ctaLabel,
    ctaHref: asPath(record.ctaHref, fallback.ctaHref),
    items: fallback.items.map((item, index) => {
      const raw = incoming[index] ?? {};
      const srcRaw = asStoredText(raw.src, item.src) || item.src;
      const staleSrc = /\b(horse|saddle|bridle|halter|tack|western_floral|hourse)\b/i.test(srcRaw);
      return {
        id: asStoredText(raw.id, item.id) || item.id,
        src: resolvePublicAssetSrc(staleSrc ? item.src : srcRaw),
        poster: resolvePublicAssetSrc(asStoredText(raw.poster, item.poster ?? "")),
        alt: asBrandText(raw.alt, item.alt),
        label: asBrandText(raw.label, item.label),
        href: asPath(raw.href, item.href),
        tone: asRiderTone(raw.tone, item.tone),
      };
    }),
  };
}

export function asShopCategories(
  value: unknown,
  images: Record<string, string>,
  colors: Record<string, string>,
): StorefrontShopCategory[] {
  const incoming = Array.isArray(value)
    ? value.map((item) => asRecord(item)).filter((record) => Object.keys(record).length > 0)
    : [];
  const byId = new Map(incoming.map((record) => [asText(record.id, ""), record]));

  return DEFAULT_SHOP_CATEGORIES.map((fallback) => {
    const record = byId.get(fallback.id) ?? {};
    const imageRaw = record.image;
    const image = resolvePublicAssetSrc(
      imageRaw === undefined || imageRaw === null
        ? images[fallback.id] || fallback.image
        : String(imageRaw).trim() || fallback.image,
    );
    const title = asBrandText(record.title, fallback.title);
    const description = asBrandText(record.description, fallback.description);
    const staleTitle =
      (fallback.id === "matching-pairs" && /\bpairs?\b/i.test(title)) ||
      (fallback.id === "shoes" && /^shoes$/i.test(title.trim())) ||
      (fallback.id === "shirts" && /^shirts$/i.test(title.trim()));
    return {
      id: fallback.id,
      title: staleTitle ? fallback.title : title,
      description,
      href: fallback.href,
      image,
      alt: asStoredText(record.alt, fallback.alt),
      icon: asIcon(record.icon, fallback.icon),
      color: resolveCategoryCardColor(
        asHex(record.color, colors[fallback.id] || fallback.color),
        fallback.color,
      ),
      hidden: asBool(record.hidden),
    };
  });
}

export function asCollectionSeo(value: unknown): Record<string, StorefrontCollectionSeo> {
  const fallback = DEFAULT_STOREFRONT_CONTENT.collectionSeo;
  const record = asRecord(value);
  const next: Record<string, StorefrontCollectionSeo> = { ...fallback };
  for (const key of Object.keys(fallback)) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
    const item = asRecord(record[key]);
    const current = fallback[key];
    if (!current) continue;
    next[key] = {
      intro: asBrandText(item.intro, current.intro),
      metaTitle: asBrandText(item.metaTitle, current.metaTitle),
      metaDescription: asBrandText(item.metaDescription, current.metaDescription),
    };
  }
  return next;
}

export function asMatchingLooks(value: unknown): StorefrontMatchingLook[] {
  if (!Array.isArray(value)) {
    return DEFAULT_STOREFRONT_CONTENT.matchingLooks;
  }
  return value
    .map((item, index) => {
      const record = asRecord(item);
      const productIds = Array.isArray(record.productIds)
        ? record.productIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 12)
        : [];
      const slug = asStoredText(record.slug, `look-${index + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "");
      return {
        id: asStoredText(record.id, `look-${index + 1}`) || `look-${index + 1}`,
        title: asStoredText(record.title, ""),
        slug: slug || `look-${index + 1}`,
        description: asStoredText(record.description, ""),
        coverSrc: asAssetSrc(record.coverSrc, ""),
        productIds,
        published: asBool(record.published),
        sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : index,
      };
    })
    .filter((item) => item.title && item.slug)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 40);
}
