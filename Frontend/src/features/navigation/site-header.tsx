"use client";

import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { type Ref, useId, useRef, useState } from "react";

import { IconBag, IconClose, IconHeart, IconMenu, IconSearch, IconUser } from "@/components/icons/icons";
import { PillCta } from "@/components/motion/pill-cta";
import { heroCtaHref, heroCtaLabel } from "@/constants/brand";
import { DEFAULT_MEGA_MENUS, type MegaMenuId, type StorefrontMegaMenu, type StorefrontNavLink } from "@/constants/storefront";
import { HeaderBrand } from "@/features/navigation/header-brand";
import { HeaderMegaPanel } from "@/features/navigation/header-mega-panel";
import { HeaderMenuExtras } from "@/features/navigation/header-menu-extras";
import { HeaderMobileMenu } from "@/features/navigation/header-mobile-menu";
import {
  formatBadge,
  hasMenu,
  isExactActive,
  isHomePath,
  isMediaHeroPath,
  isSectionActive,
  mergeNavLinks,
} from "@/features/navigation/header-nav-model";
import { ChevronIcon, HeaderNavLabel, HeaderUtilityVisual } from "@/features/navigation/header-parts";
import { SearchModal } from "@/features/navigation/search-modal";
import { SiteToast } from "@/features/navigation/site-toast";
import { useDesktopDisclosure } from "@/features/navigation/use-desktop-disclosure";
import { useHeaderScrollState } from "@/features/navigation/use-header-scroll-state";
import { useMobileMenuLock } from "@/features/navigation/use-mobile-menu-lock";
import { notifyBagOpened } from "@/lib/bag-events";
import { cn } from "@/lib/cn";
import { usePublicPathname } from "@/lib/use-public-pathname";

type SiteHeaderProps = {
  cartCount: number;
  wishlistCount: number;
  /** A session cookie is present: the icon opens the account instead of sign-in. */
  signedIn?: boolean;
  megaMenus?: Record<MegaMenuId, StorefrontMegaMenu>;
  /** CMS-managed nav links — used to control visibility, labels, and order. */
  navLinks?: StorefrontNavLink[];
};

function MenuToggle({ open, overlay, menuId, className, onToggle, buttonRef }: {
  open: boolean;
  overlay: boolean;
  menuId: string;
  className: string;
  onToggle: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={cn("site-header-menu-btn header-menu-toggle", className, overlay && "is-overlay", open && "is-open")}
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      aria-controls={menuId}
      onClick={onToggle}
    >
      <span className="header-menu-toggle-visual" aria-hidden="true">
        {open ? <IconClose /> : <IconMenu />}
      </span>
    </button>
  );
}

export function SiteHeader({
  cartCount,
  wishlistCount,
  signedIn = false,
  megaMenus = DEFAULT_MEGA_MENUS,
  navLinks,
}: SiteHeaderProps) {
  const pathname = usePublicPathname();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const path = pathname.replace(/\/$/, "") || "/";
  const isHome = isHomePath(path);
  const hasMediaHero = isMediaHeroPath(path);
  const menuId = useId();
  const megaPanelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLDivElement>(null);

  const { scrolled } = useHeaderScrollState(pathname, isHome, hasMediaHero);
  const disclosure = useDesktopDisclosure(desktopNavRef, pathname);
  const releaseMenuLock = useMobileMenuLock(open, setOpen, menuRef, toggleRef);

  const [navEpoch, setNavEpoch] = useState(pathname);
  if (navEpoch !== pathname) {
    setNavEpoch(pathname);
    setOpen(false);
    setSearchOpen(false);
    disclosure.setOpenId(null);
  }

  // White chrome while sitting over a dark media hero; compact/frosted after scroll.
  const overlay = hasMediaHero && !scrolled && !open;
  const tone = overlay ? "site-header-light" : "site-header-dark";
  const items = mergeNavLinks(navLinks);
  const openId = disclosure.openId;
  const megaCandidate = openId && openId in megaMenus ? megaMenus[openId as MegaMenuId] : undefined;
  const mega = megaCandidate && megaCandidate.cards.length > 0 ? megaCandidate : undefined;
  const activeMegaItem = openId ? items.find((item) => item.id === openId) : undefined;
  const toggleMenu = () => setOpen((value) => !value);

  return (
    <header
      data-rbeauty-header=""
      data-header-theme={overlay ? "cream" : "forest"}
      className={cn(
        "site-header",
        isHome && "site-header--home",
        hasMediaHero && "site-header--media-hero",
        overlay && "site-header--overlay",
        scrolled || open ? "site-header-scrolled site-header-compact" : "site-header-transparent",
        open && "site-header--menu-open",
        openId && "site-header--mega-open",
      )}
      suppressHydrationWarning
    >
      {scrolled || open ? <div className="site-header-frost" aria-hidden="true" /> : null}
      <div ref={desktopNavRef} className="site-header-desktop-layer">
        <div className="site-header-shell site-header-shell--voldog">
          <MenuToggle
            buttonRef={toggleRef}
            open={open}
            overlay={overlay}
            menuId={menuId}
            className="site-header-menu-btn--start"
            onToggle={toggleMenu}
          />

          <nav className="site-header-nav site-header-nav--start" aria-label="Primary navigation">
            {items.map((item) => {
              const exact = isExactActive(pathname, item.href);
              if (!hasMenu(item)) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={cn("site-header-link", tone)}
                    aria-current={exact ? "page" : undefined}
                  >
                    <HeaderNavLabel>{item.label}</HeaderNavLabel>
                  </Link>
                );
              }
              const isOpen = openId === item.id;
              const section = isSectionActive(pathname, item);
              return (
                <div
                  key={item.id}
                  className="site-header-dropdown"
                  onMouseEnter={() => disclosure.open(item.id)}
                  onMouseLeave={() => disclosure.close(false)}
                >
                  <button
                    type="button"
                    className={cn("site-header-link site-header-disclosure", tone)}
                    data-header-disclosure={item.id}
                    data-current-section={section && !exact ? "true" : undefined}
                    aria-expanded={isOpen}
                    aria-controls={megaPanelId}
                    aria-haspopup="true"
                    onClick={() => (isOpen ? disclosure.close(true) : disclosure.open(item.id, true))}
                    onKeyDown={(event) => disclosure.onTriggerKeyDown(event, item.id)}
                    onFocus={() => disclosure.openFromFocus(item.id)}
                    onBlur={disclosure.onBlur}
                  >
                    <HeaderNavLabel>
                      {item.label}
                      <ChevronIcon open={isOpen} reduceMotion={reduceMotion} />
                    </HeaderNavLabel>
                  </button>
                </div>
              );
            })}
          </nav>

          <div className="site-header-brand">
            <HeaderBrand theme={open || overlay ? "light" : "dark"} />
          </div>

          <div className="site-header-end">
            <div className={cn("site-header-icons", tone, open && "is-menu-hidden")}>
              <button
                type="button"
                className="site-header-icon-btn header-utility site-header-utility--search"
                aria-label="Search"
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen(true)}
              >
                <HeaderUtilityVisual>
                  <IconSearch />
                </HeaderUtilityVisual>
              </button>
              <Link
                href={signedIn ? "/account" : "/account/login"}
                className="site-header-icon-wrap site-header-icon-btn header-utility site-header-utility--account"
                aria-label={signedIn ? "Your account" : "Sign in"}
              >
                <HeaderUtilityVisual>
                  <IconUser />
                </HeaderUtilityVisual>
                {signedIn ? <span className="site-header-account-dot" aria-hidden="true" /> : null}
              </Link>
              <Link
                href="/wishlist"
                className="site-header-icon-wrap site-header-icon-btn header-utility site-header-utility--secondary"
                aria-label={wishlistCount > 0 ? `Wishlist, ${wishlistCount} items` : "Wishlist"}
              >
                <HeaderUtilityVisual>
                  <IconHeart />
                </HeaderUtilityVisual>
                {wishlistCount > 0 ? <span className="site-header-icon-badge">{formatBadge(wishlistCount)}</span> : null}
              </Link>
              <button
                type="button"
                className="site-header-icon-wrap site-header-icon-btn header-utility"
                aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}
                aria-haspopup="dialog"
                onClick={notifyBagOpened}
              >
                <HeaderUtilityVisual>
                  <IconBag />
                </HeaderUtilityVisual>
                {cartCount > 0 ? <span className="site-header-icon-badge">{formatBadge(cartCount)}</span> : null}
              </button>
            </div>

            <PillCta href={heroCtaHref} className={cn("site-header-shop-cta header-pill-cta", open && "is-menu-hidden")}>
              {heroCtaLabel}
            </PillCta>

            <MenuToggle
              open={open}
              overlay={overlay}
              menuId={menuId}
              className={cn("site-header-menu-btn--end", open && "is-menu-hidden")}
              onToggle={toggleMenu}
            />
          </div>
        </div>

        <HeaderMegaPanel
          panelId={megaPanelId}
          openId={openId}
          mega={mega}
          item={activeMegaItem}
          reduceMotion={reduceMotion}
          onKeepOpen={disclosure.keepOpen}
          onClose={disclosure.close}
          onBlur={disclosure.onBlur}
        />
      </div>

      <HeaderMobileMenu
        open={open}
        menuId={menuId}
        menuRef={menuRef}
        items={items}
        extras={
          <HeaderMenuExtras
            signedIn={signedIn}
            wishlistCount={wishlistCount}
            onNavigate={() => setOpen(false)}
            onSearch={() => {
              setOpen(false);
              // The menu goes away, so closing the search returns focus to the menu button.
              toggleRef.current?.focus();
              setSearchOpen(true);
            }}
          />
        }
        pathname={pathname}
        reduceMotion={reduceMotion}
        onClose={() => setOpen(false)}
        onCloseButton={() => {
          setOpen(false);
          toggleRef.current?.focus();
        }}
        onExitComplete={() => releaseMenuLock()}
      />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SiteToast />
    </header>
  );
}
