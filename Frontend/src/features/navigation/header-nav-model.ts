import { MAIN_NAV, type MainNavItem } from "@/constants/navigation-ia";
import type { StorefrontNavLink } from "@/constants/storefront";

/** Hover intent delays for the desktop mega menu. */
export const INTENT_OPEN_MS = 80;
export const INTENT_CLOSE_MS = 160;

/** Motion timings (seconds) shared by the header panels. */
export const PANEL_IN_S = 0.28;
export const PANEL_OUT_S = 0.18;
export const CHEVRON_S = 0.22;
export const MOBILE_STAGGER_S = 0.06;
export const MOBILE_STAGGER_BASE_S = 0.12;
export const MOBILE_STAGGER_CAP_S = 0.36;

/** Shop section prefixes (locale-stripped). */
const SHOP_SECTION_PREFIXES = ["/collections"] as const;

/** Merge CMS navLinks as the top-level source of truth; MAIN_NAV supplies dropdown structure. */
export function mergeNavLinks(cmsLinks?: StorefrontNavLink[]): MainNavItem[] {
  if (!cmsLinks || cmsLinks.length === 0) {
    return MAIN_NAV;
  }

  const mainById = new Map(MAIN_NAV.map((item) => [item.id, item]));
  const merged: MainNavItem[] = [];

  for (const link of cmsLinks) {
    if (link.hidden) continue;
    const template = mainById.get(link.id);
    if (template) {
      merged.push({
        ...template,
        label: link.label || template.label,
        href: link.path || template.href,
      });
      continue;
    }
    merged.push({
      id: link.id,
      label: link.label,
      href: link.path,
    });
  }

  return merged.length > 0 ? merged : MAIN_NAV;
}

export function formatBadge(count: number): string {
  return count > 9 ? "9+" : String(count);
}

function stripLocale(pathname: string): string {
  const raw = pathname.replace(/\/$/, "") || "/";
  const match = raw.match(/^\/(en|ar|fr|de|es)(?=\/|$)/i);
  if (!match) {
    return raw === "" ? "/" : raw;
  }
  const rest = raw.slice(match[0].length);
  return rest === "" ? "/" : rest;
}

export function isHomePath(path: string): boolean {
  const p = stripLocale(path);
  return p === "/";
}

/** Pages whose first viewport is a dark full-bleed media hero (header should go white). */
export function isMediaHeroPath(path: string): boolean {
  const p = stripLocale(path);
  if (isHomePath(p)) {
    return true;
  }
  if (p === "/best-sellers" || p.startsWith("/best-sellers/")) {
    return true;
  }
  if (p === "/collections" || p.startsWith("/collections/")) {
    return true;
  }
  return false;
}

export function hasMenu(item: MainNavItem): boolean {
  return ("groups" in item && Boolean(item.groups?.length)) || ("children" in item && Boolean(item.children?.length));
}

export function isExactActive(pathname: string, href: string): boolean {
  return stripLocale(pathname) === stripLocale(href);
}

export function isSectionActive(pathname: string, item: MainNavItem): boolean {
  const path = stripLocale(pathname);
  const target = stripLocale(item.href);

  if (item.id === "navShop") {
    return SHOP_SECTION_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  }

  if (hasMenu(item)) {
    return path === target || path.startsWith(`${target}/`);
  }

  return path === target;
}
