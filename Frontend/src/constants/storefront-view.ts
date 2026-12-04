import type { CSSProperties } from "react";

import type { StorefrontContent, StorefrontNavLink, StorefrontShopCategory } from "@/constants/storefront";

/** Frontend-only helpers over the shared storefront content (not mirrored from the Backend). */
export function tileStyle(color: string): CSSProperties {
  return { ["--tile-color"]: color } as CSSProperties;
}

export function visibleNavLinks(content: StorefrontContent): StorefrontNavLink[] {
  return content.navLinks.filter((item) => !item.hidden);
}

export function visibleShopCategories(content: StorefrontContent): StorefrontShopCategory[] {
  return content.shopCategories.filter((item) => !item.hidden);
}
