import Link from "next/link";

import { IconSearch } from "@/components/icons/icons";

/** Search and service links of the phone/tablet menu (desktop has these as header icons and footer links). */
export function HeaderMenuExtras({
  signedIn,
  wishlistCount,
  onNavigate,
  onSearch,
}: {
  signedIn: boolean;
  wishlistCount: number;
  onNavigate: () => void;
  onSearch: () => void;
}) {
  const links = [
    { href: "/collections", label: "All collections" },
    { href: "/wishlist", label: wishlistCount > 0 ? `Wishlist (${wishlistCount})` : "Wishlist" },
    { href: signedIn ? "/account" : "/account/login", label: signedIn ? "Your account" : "Sign in" },
    { href: "/orders/lookup", label: "Track order" },
    { href: "/contact", label: "Contact" },
  ];
  return (
    <div className="header-menu-extras">
      <button type="button" className="header-menu-search" onClick={onSearch}>
        <IconSearch />
        Search products
      </button>
      <ul className="header-menu-services">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="header-fullscreen-sublink" onClick={onNavigate}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
