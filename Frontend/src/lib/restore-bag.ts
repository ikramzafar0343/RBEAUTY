import { customizationFingerprint, sameCartLine } from "@/lib/cart-line";
import { CHECKOUT_LIMITS, type LineCustomization } from "@/schemas/order";

type BagLine = {
  productId: string;
  quantity: number;
  size?: string | null | undefined;
  color?: string | null | undefined;
  colorHex?: string | null | undefined;
  customization?: LineCustomization | null | undefined;
};

type OrderedLine = Required<{ [K in keyof BagLine]: Exclude<BagLine[K], undefined> }>;

/**
 * Puts a cancelled order's lines back into the bag. A line that is already there keeps the larger
 * quantity instead of adding up, so a repeated click or a retried request never doubles the bag.
 */
export function restoreBagLines(bag: readonly BagLine[], ordered: readonly OrderedLine[]): BagLine[] {
  const lines = bag.map((line) => ({ ...line }));
  for (const { productId, quantity, size, color, colorHex, customization } of ordered) {
    const existing = lines.find((line) => sameCartLine(line, { productId, size, color, customization }));
    if (existing) {
      existing.quantity = Math.max(existing.quantity, quantity);
    } else if (lines.length < CHECKOUT_LIMITS.maxItems) {
      lines.push({ productId, quantity, size, color, colorHex, customization: customizationFingerprint(customization) ? customization : null });
    }
  }
  return lines;
}
