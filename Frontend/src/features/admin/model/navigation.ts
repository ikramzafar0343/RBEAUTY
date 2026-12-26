import { hasAnyPermission, type Permission, type Role } from "@/constants/roles";

export type AdminNavIcon =
  | "home"
  | "orders"
  | "products"
  | "categories"
  | "promos"
  | "messages"
  | "newsletter"
  | "storefront"
  | "payments"
  | "support";

export type AdminNavItem = {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly icon: AdminNavIcon;
  /** Empty = every admin role. Otherwise the user needs any one of these (mirrors backend checks). */
  readonly permissions: readonly Permission[];
  /** Other path prefixes that belong to this item (e.g. product editor under Products). */
  readonly matches?: readonly string[];
};

export type AdminNavGroup = {
  readonly id: string;
  readonly label: string | null;
  readonly items: readonly AdminNavItem[];
};

export const STOREFRONT_EDITOR_HREF = "/admin/online-store";

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "main",
    label: null,
    items: [{ id: "home", label: "Home", href: "/admin", icon: "home", permissions: [] }],
  },
  {
    id: "commerce",
    label: "Commerce",
    items: [
      { id: "orders", label: "Orders", href: "/admin/orders", icon: "orders", permissions: ["MANAGE_ORDERS"] },
      {
        id: "messages",
        label: "Messages",
        href: "/admin/messages",
        icon: "messages",
        permissions: ["MANAGE_ORDERS"],
      },
      {
        id: "support",
        label: "Live chat",
        href: "/admin/support",
        icon: "support",
        permissions: ["MANAGE_SUPPORT"],
      },
      {
        id: "products",
        label: "Products",
        href: "/admin/inventory",
        icon: "products",
        permissions: ["MANAGE_PRODUCTS", "MANAGE_INVENTORY"],
        matches: ["/admin/products"],
      },
      {
        id: "categories",
        label: "Collections",
        href: "/admin/categories",
        icon: "categories",
        permissions: ["MANAGE_PRODUCTS"],
      },
      {
        id: "newsletter",
        label: "Newsletter",
        href: "/admin/newsletter",
        icon: "newsletter",
        permissions: ["MANAGE_CMS"],
      },
      { id: "promos", label: "Discounts", href: "/admin/promos", icon: "promos", permissions: ["MANAGE_PRODUCTS"] },
    ],
  },
  {
    id: "sales-channels",
    label: "Sales channel",
    items: [
      {
        id: "online-store",
        label: "Online Store",
        href: STOREFRONT_EDITOR_HREF,
        icon: "storefront",
        permissions: ["MANAGE_CMS"],
      },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    items: [
      {
        id: "payments",
        label: "Payments",
        href: "/admin/settings/payments",
        icon: "payments",
        permissions: ["MANAGE_INTEGRATIONS"],
      },
      {
        id: "support-settings",
        label: "Chat assistant",
        href: "/admin/settings/support",
        icon: "support",
        permissions: ["MANAGE_SUPPORT"],
      },
    ],
  },
];

export function navGroupsForRole(role: Role): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.permissions.length === 0 || hasAnyPermission(role, item.permissions)),
  })).filter((group) => group.items.length > 0);
}

export function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.href === "/admin") {
    return pathname === "/admin";
  }
  const prefixes = [item.href, ...(item.matches ?? [])];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export type Crumb = { label: string; href?: string | undefined };

/** Breadcrumb trail for the top bar, derived from the URL so every admin route gets one. */
export function crumbsForPath(pathname: string): Crumb[] {
  const items = ADMIN_NAV_GROUPS.flatMap((group) => group.items);
  if (pathname === "/admin") {
    return [{ label: "Home" }];
  }
  const item = items.find((entry) => entry.href !== "/admin" && isNavItemActive(pathname, entry));
  if (!item) {
    return [{ label: "Admin", href: "/admin" }];
  }
  const rest = pathname.slice(item.href.length).split("/").filter(Boolean);
  if (pathname.startsWith("/admin/products/")) {
    const tail = pathname.endsWith("/new") ? "Add product" : "Edit product";
    return [{ label: item.label, href: item.href }, { label: tail }];
  }
  if (rest.length === 0) {
    return [{ label: item.label }];
  }
  return [{ label: item.label, href: item.href }, { label: decodeURIComponent(rest[rest.length - 1] ?? "") }];
}
