"use client";

import { useEffect, useState } from "react";

import {
  HERO_COMPACT_EVENT,
  HERO_DESKTOP_LAYOUT_MQ,
  HERO_INTRO_EVENT,
  type HeroCompactDetail,
  type HeroIntroDetail,
  readHeroCompact,
} from "@/components/motion/hero-wordmark-events";

/**
 * Header chrome state: `scrolled` (compact header) and `introActive` (hero intro playing).
 * On the desktop homepage the hero timeline owns the compact switch; elsewhere a scroll
 * threshold (taller over media heroes) flips the chrome.
 */
export function useHeaderScrollState(pathname: string, isHome: boolean, hasMediaHero = false) {
  const [scrolled, setScrolled] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [heroDesktop, setHeroDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(HERO_DESKTOP_LAYOUT_MQ);
    const sync = () => setHeroDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onIntro = (event: Event) => {
      const detail = (event as CustomEvent<HeroIntroDetail>).detail;
      setIntroActive(Boolean(detail?.active));
    };
    window.addEventListener(HERO_INTRO_EVENT, onIntro);
    return () => window.removeEventListener(HERO_INTRO_EVENT, onIntro);
  }, []);

  useEffect(() => {
    if (isHome && heroDesktop) {
      const onCompact = (event: Event) => {
        const detail = (event as CustomEvent<HeroCompactDetail>).detail;
        setScrolled(Boolean(detail?.compact));
      };
      const current = readHeroCompact();
      const frame = window.requestAnimationFrame(() => {
        if (current !== null) {
          setScrolled(current);
        }
      });
      window.addEventListener(HERO_COMPACT_EVENT, onCompact);
      return () => {
        window.cancelAnimationFrame(frame);
        window.removeEventListener(HERO_COMPACT_EVENT, onCompact);
      };
    }

    const hero = document.querySelector(".home-hero-panel, .collection-hero");
    const threshold =
      hasMediaHero && hero instanceof HTMLElement
        ? Math.max(160, hero.getBoundingClientRect().height * 0.55)
        : 48;
    let past = window.scrollY > threshold;
    const onScroll = () => {
      const next = window.scrollY > threshold;
      if (next === past) {
        return;
      }
      past = next;
      setScrolled(next);
    };
    const frame = window.requestAnimationFrame(() => {
      setScrolled(past);
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname, isHome, heroDesktop, hasMediaHero]);

  return { scrolled, introActive };
}
