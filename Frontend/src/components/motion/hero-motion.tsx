"use client";

import { useGSAP } from "@gsap/react";

import { FONT_DEADLINE_MS, INTERRUPT_SCROLL_PX, queryHero, SCROLL_DISTANCE, waitForFonts } from "@/components/motion/hero-nodes";
import { applyHeroProgress, clearFeatureStyles, resetProgressStyles, settleEntrance } from "@/components/motion/hero-styles";
import { armIntro, attachInterrupts, bindDebugTimeline, createIntroTimeline, setupProgress } from "@/components/motion/hero-timeline";
import {
  HERO_COMPACT_MQ,
  HERO_DESKTOP_MQ,
  isHeroDesktopLayout,
  notifyHeroCompact,
  shouldPlayHeroIntro,
  writeHeroSessionSeen,
} from "@/components/motion/hero-wordmark-events";
import { gsap, registerGsapPlugins, ScrollTrigger } from "@/components/motion/motion-config";

/**
 * Three-layer hero wordmark: temporary intro, progress-driven H1, compact header notify.
 */
export function useHeroMotion() {
  useGSAP(() => {
    registerGsapPlugins();
    const root = document.querySelector(".home-flow");
    if (!(root instanceof HTMLElement)) {
      return;
    }

    const nodes = queryHero(root);
    if (!nodes) {
      root.classList.add("is-hero-ready");
      return;
    }

    document.documentElement.classList.add("home-motion-ready");

    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => {
      settleEntrance(nodes);
      resetProgressStyles(nodes);
      root.classList.add("is-hero-ready");
      const compactRef = { value: false };
      const onScroll = () => {
        if (!isHeroDesktopLayout()) {
          return;
        }
        const p = Math.max(0, Math.min(1, window.scrollY / SCROLL_DISTANCE));
        const compact = p >= 0.5;
        if (compact !== compactRef.value) {
          compactRef.value = compact;
          notifyHeroCompact(compact);
        }
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        window.removeEventListener("scroll", onScroll);
        clearFeatureStyles(nodes);
      };
    });

    mm.add(HERO_COMPACT_MQ, () => {
      notifyHeroCompact(false);
      settleEntrance(nodes);
      resetProgressStyles(nodes);

      let removeInterrupts: (() => void) | undefined;
      let restrainedTween: gsap.core.Tween | undefined;
      const playRestrained = shouldPlayHeroIntro();
      if (playRestrained && nodes.wordmarkReveal) {
        gsap.set(nodes.wordmarkReveal, { y: 24, skewY: 4, opacity: 0 });
        restrainedTween = gsap.to(nodes.wordmarkReveal, {
          y: 0,
          skewY: 0,
          opacity: 1,
          duration: 0.6,
          ease: "power2.out",
          onComplete: () => {
            writeHeroSessionSeen();
            root.classList.add("is-hero-ready");
          },
        });
        const settle = () => {
          restrainedTween?.progress(1);
          writeHeroSessionSeen();
          root.classList.add("is-hero-ready");
          removeInterrupts?.();
        };
        removeInterrupts = attachInterrupts(settle);
      } else {
        root.classList.add("is-hero-ready");
        if (!playRestrained) {
          writeHeroSessionSeen();
        }
      }

      return () => {
        removeInterrupts?.();
        restrainedTween?.kill();
        clearFeatureStyles(nodes);
      };
    });

    mm.add(HERO_DESKTOP_MQ, () => {
      const compactRef = { value: false };
      let active = true;
      let settled = false;
      let removeInterrupts: (() => void) | undefined;
      let clearDebug: (() => void) | undefined;
      let settleRaf = 0;
      const introTl = createIntroTimeline(nodes);
      // Lenis runs on the same desktop fine-pointer path — pin + smooth scroll rubber-bands.
      const progressTriggers = setupProgress(nodes, compactRef, false);
      const currentProgress = () => progressTriggers[progressTriggers.length - 1]?.progress ?? 0;

      const syncProgress = () => {
        ScrollTrigger.refresh();
        applyHeroProgress(nodes, currentProgress(), compactRef);
      };

      const settleIntro = () => {
        if (settled) {
          return;
        }
        settled = true;
        introTl.progress(1).pause();
        settleEntrance(nodes);
        applyHeroProgress(nodes, currentProgress(), compactRef);
        window.cancelAnimationFrame(settleRaf);
        settleRaf = window.requestAnimationFrame(() => {
          if (!active) {
            return;
          }
          applyHeroProgress(nodes, currentProgress(), compactRef);
        });
        writeHeroSessionSeen();
        root.classList.add("is-hero-ready");
        removeInterrupts?.();
        document.documentElement.classList.remove("hero-intro-active");
      };

      // Refresh first so restored scrollY maps to the correct progress before any header notify.
      syncProgress();

      if (!shouldPlayHeroIntro()) {
        settleEntrance(nodes);
        syncProgress();
        writeHeroSessionSeen();
        root.classList.add("is-hero-ready");
      } else {
        void waitForFonts(FONT_DEADLINE_MS)
          .then((fonts) => {
            if (!active) {
              return;
            }
            if (window.scrollY > INTERRUPT_SCROLL_PX || fonts === "timeout") {
              settleEntrance(nodes);
              syncProgress();
              writeHeroSessionSeen();
              root.classList.add("is-hero-ready");
              return;
            }

            document.documentElement.classList.add("hero-intro-active");
            armIntro(nodes);
            introTl.eventCallback("onComplete", () => {
              settled = true;
              settleEntrance(nodes);
              applyHeroProgress(nodes, currentProgress(), compactRef);
              writeHeroSessionSeen();
              root.classList.add("is-hero-ready");
              document.documentElement.classList.remove("hero-intro-active");
              removeInterrupts?.();
            });
            clearDebug = bindDebugTimeline(introTl);
            removeInterrupts = attachInterrupts(settleIntro);
            introTl.play(0);
            ScrollTrigger.refresh();
          })
          .catch(() => {
            if (!active) {
              return;
            }
            settleEntrance(nodes);
            syncProgress();
            root.classList.add("is-hero-ready");
            document.documentElement.classList.remove("hero-intro-active");
          });
      }

      return () => {
        active = false;
        window.cancelAnimationFrame(settleRaf);
        removeInterrupts?.();
        clearDebug?.();
        introTl.kill();
        progressTriggers.forEach((trigger) => trigger.kill());
        clearFeatureStyles(nodes);
      };
    });

    return () => {
      mm.revert();
    };
  });
}
