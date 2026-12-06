import type { CommerceSettings } from "@/constants/commerce";
import type { StorefrontContent, StorefrontTheme } from "@/constants/storefront";

/** The editable document: what the draft endpoint stores. */
export type StorefrontDocument = {
  commerce: CommerceSettings;
  theme: StorefrontTheme;
  content: StorefrontContent;
};

/** Draft bookkeeping returned by every draft action (contract #5). */
export type DraftMeta = {
  version: number;
  updatedAt: string | null;
  publishedAt: string | null;
  hasUnpublishedChanges: boolean;
};

export type DraftSnapshot = DraftMeta & { document: StorefrontDocument };

export type ContentUpdater = <K extends keyof StorefrontContent>(
  key: K,
  value: StorefrontContent[K] | ((current: StorefrontContent[K]) => StorefrontContent[K]),
) => void;

/** Published product the editor can feature (best sellers, matching looks). */
export type ProductOption = { id: string; sku: string; title: string };

/** Live product collection for shop-card href dropdowns. */
export type CollectionOption = { slug: string; label: string };

/** What each section's settings panel receives. */
export type SectionEditorProps = {
  document: StorefrontDocument;
  setContent: ContentUpdater;
  setTheme: (patch: Partial<StorefrontTheme>) => void;
  setCommerce: (patch: Partial<CommerceSettings>) => void;
  /** Ask the preview to show another page (e.g. a collection) while editing it. */
  previewPath: (path: string) => void;
  productOptions: readonly ProductOption[];
  collectionOptions: readonly CollectionOption[];
};

/** Replace one item of an array immutably. */
export function replaceAt<T>(items: readonly T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

/** Move one item within an array immutably. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) {
    return [...items];
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (!item) {
    return [...items];
  }
  next.splice(to, 0, item);
  return next;
}
