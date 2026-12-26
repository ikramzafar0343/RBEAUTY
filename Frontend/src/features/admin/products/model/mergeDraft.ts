import type { ProductDraft, ProductDraftField } from "./productDraft";

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const FIELD_LABELS: Record<ProductDraftField, string> = {
  title: "Title",
  status: "Status",
  categories: "Collections",
  bestSeller: "Best seller",
  intro: "Short description",
  detail: "Description",
  highlights: "Highlights",
  images: "Photos",
  tileColor: "Card backdrop",
  glowMode: "Glow",
  glowColor: "Glow colour",
  price: "Price",
  compareAtPrice: "Compare-at price",
  discountType: "Discount type",
  discount: "Discount",
  stock: "Stock",
  variantStock: "Stock per size and colour",
  sizes: "Sizes",
  colors: "Colours",
  returnPolicy: "Return policy",
};

/**
 * Three-way merge: fields edited since `base` keep what was typed, all others take `latest`.
 * `clashes` names the fields both sides changed to different values, for the user to review.
 */
export function mergeDraft(
  base: ProductDraft,
  mine: ProductDraft,
  latest: ProductDraft,
): { draft: ProductDraft; clashes: string[] } {
  const draft: ProductDraft = { ...latest };
  const clashes: string[] = [];
  const take = <K extends ProductDraftField>(field: K) => {
    if (same(mine[field], base[field])) {
      return;
    }
    draft[field] = mine[field];
    if (!same(latest[field], base[field]) && !same(latest[field], mine[field])) {
      clashes.push(FIELD_LABELS[field]);
    }
  };
  (Object.keys(FIELD_LABELS) as ProductDraftField[]).forEach(take);
  return { draft, clashes };
}
