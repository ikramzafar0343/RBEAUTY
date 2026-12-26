import { choiceStock } from "@/constants/catalog";
import type { ProductVariant } from "@/types/product";

type Options = { stock: number; sizes: string[]; colors: Array<{ name: string }>; variants: ProductVariant[] };

/** The colour to show for a size: the current one if it is left in that size, else the first that is. */
export function colorForSize(product: Options, size: string, color: string): string {
  if (choiceStock(product, { size, color }) > 0) {
    return color;
  }
  return product.colors.find((item) => choiceStock(product, { size, color: item.name }) > 0)?.name ?? color;
}

/** Which options cannot be picked, and the sentence that says so. Nothing is off with a single stock number. */
export function optionAvailability(
  product: Options,
  size: string,
): { soldOutSizes: string[]; soldOutColors: string[]; note: string | null } {
  if (product.variants.length === 0) {
    return { soldOutSizes: [], soldOutColors: [], note: null };
  }
  const colors = product.colors.map((item) => item.name);
  const soldOutSizes = product.sizes.filter((value) =>
    (colors.length > 0 ? colors : [null]).every((color) => choiceStock(product, { size: value, color }) < 1),
  );
  const soldOutColors = colors.filter((color) => choiceStock(product, { size, color }) < 1);
  const notes = [
    soldOutSizes.length > 0 ? `Sold out: ${soldOutSizes.join(", ")}.` : "",
    soldOutColors.length > 0 ? `Sold out${size ? ` in ${size}` : ""}: ${soldOutColors.join(", ")}.` : "",
  ].filter(Boolean);
  return { soldOutSizes, soldOutColors, note: notes.join(" ") || null };
}
