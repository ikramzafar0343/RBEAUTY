"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { type ReactNode, type RefObject, useState } from "react";

import { RibbonMarquee } from "@/components/brand/ribbon-marquee";
import { IconClose } from "@/components/icons/icons";
import { EASE, MOTION } from "@/components/motion/motion-config";
import type { MainNavItem } from "@/constants/navigation-ia";
import {
  hasMenu,
  isExactActive,
  isSectionActive,
  MOBILE_STAGGER_BASE_S,
  MOBILE_STAGGER_CAP_S,
  MOBILE_STAGGER_S,
} from "@/features/navigation/header-nav-model";
import { MenuArrowCue } from "@/features/navigation/header-parts";
import { cn } from "@/lib/cn";

type HeaderMobileMenuProps = {
  open: boolean;
  menuId: string;
  menuRef: RefObject<HTMLDivElement | null>;
  items: MainNavItem[];
  /** Search button and service links under the main list. */
  extras: ReactNode;
  pathname: string;
  reduceMotion: boolean | null;
  onClose: () => void;
  onCloseButton: () => void;
  onExitComplete: () => void;
};

function Sublinks({ item, onClose }: { item: MainNavItem; onClose: () => void }) {
  return (
    <div className="header-fullscreen-panel">
      <Link href={item.href} className="header-fullscreen-sublink" onClick={onClose}>
        View all
      </Link>
      {"groups" in item && item.groups
        ? item.groups.map((group) => (
            <div key={group.id} className="header-fullscreen-group">
              <p className="header-fullscreen-group-label">{group.label}</p>
              {group.links.map((link) => (
                <Link key={link.id} href={link.href} className="header-fullscreen-sublink" onClick={onClose}>
                  {link.label}
                </Link>
              ))}
            </div>
          ))
        : null}
      {"children" in item && item.children
        ? item.children.map((link) => (
            <Link key={link.id} href={link.href} className="header-fullscreen-sublink" onClick={onClose}>
              {link.label}
            </Link>
          ))
        : null}
    </div>
  );
}

/** Full-screen navigation for small screens, revealed with a clip-path wipe. */
export function HeaderMobileMenu({
  open,
  menuId,
  menuRef,
  items,
  extras,
  pathname,
  reduceMotion,
  onClose,
  onCloseButton,
  onExitComplete,
}: HeaderMobileMenuProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(pathname);
  if (epoch !== pathname) {
    setEpoch(pathname);
    setExpandedId(null);
  }

  return (
    <AnimatePresence onExitComplete={onExitComplete}>
      {open ? (
        <motion.div
          ref={menuRef}
          id={menuId}
          key="fullscreen-menu"
          className="header-fullscreen-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          initial={reduceMotion ? false : { clipPath: "inset(0 0 100% 0)" }}
          animate={{
            clipPath: "inset(0 0 0% 0)",
            transition: reduceMotion ? { duration: 0 } : { duration: MOTION.menuInMs / 1000, ease: EASE.menuIn },
          }}
          exit={{
            clipPath: "inset(0 0 100% 0)",
            transition: reduceMotion ? { duration: 0 } : { duration: MOTION.menuOutMs / 1000, ease: EASE.menuOut },
          }}
        >
          <button type="button" className="header-fullscreen-close" aria-label="Close menu" onClick={onCloseButton}>
            <IconClose />
          </button>

          <nav className="header-fullscreen-nav" aria-label="Mobile navigation">
            <ul className="header-fullscreen-list">
              {items.map((item, i) => {
                const expanded = expandedId === item.id;
                const exact = isExactActive(pathname, item.href);
                const active = exact || isSectionActive(pathname, item);
                const delay = reduceMotion ? 0 : Math.min(MOBILE_STAGGER_BASE_S + i * MOBILE_STAGGER_S, MOBILE_STAGGER_CAP_S);
                return (
                  <motion.li
                    key={item.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay, duration: reduceMotion ? 0 : 0.4, ease: EASE.out }}
                    className="header-fullscreen-item"
                  >
                    {hasMenu(item) ? (
                      <>
                        <button
                          type="button"
                          className={cn("header-fullscreen-link", active && "is-active")}
                          aria-expanded={expanded}
                          onClick={() => setExpandedId((id) => (id === item.id ? null : item.id))}
                        >
                          <span className="header-fullscreen-cue" aria-hidden="true">
                            {active || expanded ? <MenuArrowCue /> : null}
                          </span>
                          <span className="header-fullscreen-label">{item.label}</span>
                        </button>
                        {expanded ? <Sublinks item={item} onClose={onClose} /> : null}
                      </>
                    ) : (
                      <Link
                        href={item.href}
                        className={cn("header-fullscreen-link", active && "is-active")}
                        aria-current={exact ? "page" : undefined}
                        onClick={onClose}
                      >
                        <span className="header-fullscreen-cue" aria-hidden="true">
                          {active ? <MenuArrowCue /> : null}
                        </span>
                        <span className="header-fullscreen-label">{item.label}</span>
                      </Link>
                    )}
                  </motion.li>
                );
              })}
            </ul>
            {extras}
          </nav>

          <div className="header-fullscreen-ribbon">
            <RibbonMarquee tone="lime" pathId="headerMenuRibbon" />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
