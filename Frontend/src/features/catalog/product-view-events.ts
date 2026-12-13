/**
 * The buy box and the gallery are separate client islands on the product page. Picking a colour
 * that has its own photo tells the gallery to show it.
 */
export const SHOW_PRODUCT_IMAGE_EVENT = "rbeauty:show-product-image";

export function showProductImage(url: string): void {
  window.dispatchEvent(new CustomEvent<string>(SHOW_PRODUCT_IMAGE_EVENT, { detail: url }));
}
