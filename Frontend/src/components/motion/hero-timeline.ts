import {
  type HeroNodes,
  INTERRUPT_SCROLL_PX,
  PIN_DISTANCE,
  SCROLL_DISTANCE,
  SCROLL_KEYS,
} from "@/components/motion/hero-nodes";
import { applyHeroProgress } from "@/components/motion/hero-styles";
import { notifyHeroIntro } from "@/components/motion/hero-wordmark-events";
import { gsap, ScrollTrigger } from "@/components/motion/motion-config";

/** Intro timeline, scroll-progress triggers and the user-intent interrupts that skip the intro. */
export function attachInterrupts(onSettle: () => void): () => void {
  const onScroll = () => {
    if (window.scrollY > INTERRUPT_SCROLL_PX) {
      onSettle();
    }
  };
  const onWheel = () => onSettle();
  const onTouch = () => onSettle();
  const onKey = (event: KeyboardEvent) => {
    if (SCROLL_KEYS.has(event.key)) {
      onSettle();
    }
  };
  const onPointer = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (target.closest("[data-rbeauty-header] a, [data-rbeauty-header] button, .home-hero-cta, .home-hero-cta-wrap")) {
      onSettle();
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("wheel", onWheel, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onPointer, true);
  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerdown", onPointer, true);
  };
}

export function createIntroTimeline(nodes: HeroNodes): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true });
  if (nodes.backdrop) {
    tl.fromTo(
      nodes.backdrop,
      { scale: 0.2, opacity: 0, transformOrigin: "50% 50%" },
      { scale: 0.3, opacity: 1, duration: 1.2, ease: "power1.inOut", immediateRender: false },
      0,
    );
    tl.to(nodes.backdrop, { scale: 1, duration: 1.2, ease: "power4.out" }, 1.9);
  }
  if (nodes.introMotion) {
    tl.fromTo(
      nodes.introMotion,
      { y: 50, scale: 0.9, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.8, ease: "power2.out", immediateRender: false },
      0.4,
    );
    tl.to(nodes.introMotion, { opacity: 0, scale: 0.9, duration: 0.6, ease: "power1.inOut" }, 2.0);
  }
  if (nodes.introType) {
    tl.fromTo(
      nodes.introType,
      { y: 200, skewY: 15, opacity: 0 },
      { y: 0, skewY: 0, opacity: 1, duration: 0.8, ease: "power2.out", immediateRender: false },
      0.6,
    );
    tl.to(nodes.introType, { opacity: 0, scale: 0.85, duration: 0.7, ease: "power4.out" }, 1.4);
  }
  if (nodes.wordmarkReveal) {
    tl.fromTo(
      nodes.wordmarkReveal,
      { y: -30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: "revealEase", immediateRender: false },
      2.4,
    );
  }
  if (nodes.subjectReveal) {
    tl.fromTo(
      nodes.subjectReveal,
      { opacity: 0 },
      { opacity: 1, duration: 0.65, ease: "power2.out", immediateRender: false },
      2.4,
    );
  }
  return tl;
}

export function armIntro(nodes: HeroNodes): void {
  nodes.introAnchor?.classList.add("is-active");
  if (nodes.introAnchor) {
    gsap.set(nodes.introAnchor, { autoAlpha: 1 });
  }
  if (nodes.backdrop) {
    gsap.set(nodes.backdrop, {
      scale: 0.2,
      opacity: 0,
      visibility: "visible",
      transformOrigin: "50% 50%",
      willChange: "transform, opacity",
    });
  }
  if (nodes.introMotion) {
    gsap.set(nodes.introMotion, { y: 50, scale: 0.9, opacity: 0, willChange: "transform, opacity" });
  }
  if (nodes.introType) {
    gsap.set(nodes.introType, { y: 200, skewY: 15, opacity: 0, willChange: "transform, opacity" });
  }
  if (nodes.wordmarkReveal) {
    gsap.set(nodes.wordmarkReveal, { y: -30, opacity: 0 });
  }
  if (nodes.subjectReveal) {
    gsap.set(nodes.subjectReveal, { opacity: 0 });
  }
  notifyHeroIntro(true);
}

export function bindDebugTimeline(tl: gsap.core.Timeline): () => void {
  if (process.env.NODE_ENV !== "development") {
    return () => undefined;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("heroDebug")) {
      return () => undefined;
    }
    (window as Window & { __rbeautyHeroTl?: gsap.core.Timeline }).__rbeautyHeroTl = tl;
    return () => {
      const tagged = window as Window & { __rbeautyHeroTl?: gsap.core.Timeline };
      if (tagged.__rbeautyHeroTl === tl) {
        delete tagged.__rbeautyHeroTl;
      }
    };
  } catch {
    return () => undefined;
  }
}

export function setupProgress(nodes: HeroNodes, compactRef: { value: boolean }, withPin: boolean): ScrollTrigger[] {
  const triggers: ScrollTrigger[] = [];
  if (withPin) {
    triggers.push(
      ScrollTrigger.create({
        trigger: nodes.hero,
        start: "top top",
        end: `+=${PIN_DISTANCE}`,
        pin: nodes.scrollWrap,
        pinSpacing: true,
        anticipatePin: 1,
      }),
    );
  }
  triggers.push(
    ScrollTrigger.create({
      trigger: nodes.hero,
      start: "top top",
      end: `+=${SCROLL_DISTANCE}`,
      onUpdate: (self) => applyHeroProgress(nodes, self.progress, compactRef),
      onRefresh: (self) => applyHeroProgress(nodes, self.progress, compactRef),
    }),
  );
  return triggers;
}
