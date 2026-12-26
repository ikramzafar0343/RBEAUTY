"use client";

import Link from "next/link";

import { signOutAction } from "@/features/account/auth-actions";
import { usePublicPathname } from "@/lib/use-public-pathname";

const LINKS = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/settings", label: "Account settings" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/account" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function AccountNav() {
  const pathname = usePublicPathname();
  return (
    <nav className="account-nav" aria-label="Your account">
      <ul className="account-nav-list">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={isActive(pathname, link.href) ? "page" : undefined}
              className="account-nav-link"
            >
              {link.label}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/wishlist" className="account-nav-link">
            Wishlist
          </Link>
        </li>
      </ul>
      <form action={signOutAction}>
        <button type="submit" className="account-nav-signout">
          Sign out
        </button>
      </form>
    </nav>
  );
}
