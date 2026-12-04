"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import type { FocusEvent as ReactFocusEvent } from "react";

import { EASE } from "@/components/motion/motion-config";
import type { MainNavItem } from "@/constants/navigation-ia";
import type { StorefrontMegaMenu } from "@/constants/storefront";
import { PANEL_IN_S, PANEL_OUT_S } from "@/features/navigation/header-nav-model";
import { MegaCardImage } from "@/features/navigation/header-parts";

type HeaderMegaPanelProps = {
  panelId: string;
  openId: string | null;
  mega: StorefrontMegaMenu | undefined;
  item: MainNavItem | undefined;
  reduceMotion: boolean | null;
  onKeepOpen: (id: string) => void;
  onClose: (immediate?: boolean) => void;
  onBlur: (event: ReactFocusEvent<HTMLElement>) => void;
};

/** Desktop mega menu: headline, "View all", and image cards for the open nav item. */
export function HeaderMegaPanel({ panelId, openId, mega, item, reduceMotion, onKeepOpen, onClose, onBlur }: HeaderMegaPanelProps) {
  return (
    <AnimatePresence>
      {mega && item && openId ? (
        <motion.div
          id={panelId}
          key={`mega-${openId}`}
          className="header-mega-panel"
          role="region"
          aria-label={`${item.label} menu`}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: reduceMotion ? 0 : PANEL_IN_S, ease: EASE.out },
          }}
          exit={{
            opacity: 0,
            y: reduceMotion ? 0 : 8,
            transition: { duration: reduceMotion ? 0 : PANEL_OUT_S, ease: EASE.out },
          }}
          onMouseEnter={() => onKeepOpen(openId)}
          onMouseLeave={() => onClose(false)}
          onFocusCapture={() => onKeepOpen(openId)}
          onBlurCapture={onBlur}
        >
          <div className="header-mega-inner">
            <div className="header-mega-top">
              <h2 className="header-mega-headline">{mega.headline}</h2>
              <Link href={item.href} className="header-mega-view-all" onClick={() => onClose(true)}>
                View all
              </Link>
            </div>
            <ul className="header-mega-grid">
              {mega.cards.map((card) => (
                <li key={card.id}>
                  <Link href={card.href} className="header-mega-card" onClick={() => onClose(true)}>
                    <span className="header-mega-card-media">
                      <MegaCardImage src={card.image} alt="" />
                    </span>
                    <span className="header-mega-card-label">{card.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
