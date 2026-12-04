"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { CmsImage } from "@/components/media/cms-image";
import { EASE } from "@/components/motion/motion-config";
import { CHEVRON_S } from "@/features/navigation/header-nav-model";

export function HeaderNavLabel({ children }: { children: ReactNode }) {
  return <span className="header-nav-label">{children}</span>;
}

export function HeaderUtilityVisual({ children }: { children: ReactNode }) {
  return <span className="header-utility-visual">{children}</span>;
}

export function ChevronIcon({ open, reduceMotion }: { open: boolean; reduceMotion: boolean | null }) {
  return (
    <motion.span
      className="header-nav-chevron"
      aria-hidden="true"
      animate={{ rotate: open ? 180 : 0 }}
      transition={{ duration: reduceMotion ? 0 : CHEVRON_S, ease: EASE.out }}
    >
      <svg viewBox="0 0 12 12" width="10" height="10" fill="none">
        <path d="M2.5 4.25 6 7.75l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </motion.span>
  );
}

export function MenuArrowCue() {
  return (
    <span className="header-fullscreen-arrow" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
        <path
          d="M3 8h10M9 4l4 4-4 4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function MegaCardImage({ src, alt }: { src?: string; alt: string }) {
  const resolved = String(src ?? "").trim();
  if (!resolved) {
    return <span className="header-mega-card-placeholder" aria-hidden="true" />;
  }
  return <CmsImage src={resolved} alt={alt} fill sizes="(max-width: 1024px) 40vw, 220px" className="header-mega-card-img" />;
}
