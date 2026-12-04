import type { HeroNodes } from "@/components/motion/hero-nodes";
import { notifyHeroCompact, notifyHeroIntro } from "@/components/motion/hero-wordmark-events";
import { gsap } from "@/components/motion/motion-config";

/** Inline-style states of the hero: settled, cleared, and scroll-progress driven. */
export function hideIntro(nodes: HeroNodes): void {
  if (nodes.introAnchor) {
    nodes.introAnchor.classList.remove("is-active");
    gsap.set(nodes.introAnchor, { autoAlpha: 0 });
  }
  if (nodes.introMotion) {
    gsap.set(nodes.introMotion, { clearProps: "willChange" });
  }
  if (nodes.introType) {
    gsap.set(nodes.introType, { clearProps: "willChange" });
  }
  if (nodes.backdrop) {
    gsap.set(nodes.backdrop, { clearProps: "willChange" });
  }
}

export function settleEntrance(nodes: HeroNodes): void {
  // Colour mode: panel owns the settled fill — hide the intro plate.
  // Image / video mode: cover media lives on this plate — keep it full-bleed.
  if (nodes.backdrop) {
    const keepMedia = nodes.panel.dataset.backdropMedia === "true";
    gsap.set(nodes.backdrop, {
      scale: 1,
      opacity: keepMedia ? 1 : 0,
      visibility: keepMedia ? "visible" : "hidden",
      clearProps: keepMedia ? "willChange,transform" : "willChange",
    });
  }
  if (nodes.wordmarkReveal) {
    gsap.set(nodes.wordmarkReveal, { y: 0, opacity: 1, skewY: 0 });
  }
  if (nodes.subjectReveal) {
    gsap.set(nodes.subjectReveal, { opacity: 1 });
  }
  hideIntro(nodes);
  notifyHeroIntro(false);
}

export function clearFeatureStyles(nodes: HeroNodes): void {
  settleEntrance(nodes);
  resetProgressStyles(nodes);
  if (nodes.backdrop) {
    gsap.set(nodes.backdrop, { clearProps: "transform,opacity,scale,willChange" });
  }
  if (nodes.introMotion) {
    gsap.set(nodes.introMotion, { clearProps: "transform,opacity,scale,y,willChange" });
  }
  if (nodes.introType) {
    gsap.set(nodes.introType, { clearProps: "transform,opacity,scale,y,skewY,willChange" });
  }
  if (nodes.introAnchor) {
    gsap.set(nodes.introAnchor, { clearProps: "autoAlpha,opacity,visibility" });
  }
  if (nodes.wordmarkReveal) {
    gsap.set(nodes.wordmarkReveal, { clearProps: "transform,opacity,y,skewY" });
  }
  if (nodes.subjectReveal) {
    gsap.set(nodes.subjectReveal, { clearProps: "opacity" });
  }
  if (nodes.wordmarkScroll) {
    gsap.set(nodes.wordmarkScroll, { clearProps: "transform,opacity,y,scale" });
  }
  gsap.set(nodes.scene, { clearProps: "transform,opacity,scale" });
  gsap.set(nodes.panel, { clearProps: "transform,opacity,scale" });
  document.documentElement.classList.remove("hero-intro-active");
  notifyHeroIntro(false);
}

export function applyHeroProgress(nodes: HeroNodes, rawProgress: number, compactRef: { value: boolean }): void {
  const p = Math.max(0, Math.min(1, rawProgress));
  const q = Math.max(0, p - 0.5);
  if (nodes.wordmarkScroll) {
    gsap.set(nodes.wordmarkScroll, {
      y: 50 * p,
      scale: 1 - 0.5 * p,
      opacity: Math.max(0, 1 - 2 * p),
      transformOrigin: "50% 0%",
    });
  }
  gsap.set(nodes.scene, {
    scale: 1 - 0.5 * q,
    opacity: 1 - 0.2 * q,
    transformOrigin: "50% 100%",
  });
  const compact = p >= 0.5;
  if (compact !== compactRef.value) {
    compactRef.value = compact;
    notifyHeroCompact(compact);
  }
}

export function resetProgressStyles(nodes: HeroNodes): void {
  if (nodes.wordmarkScroll) {
    gsap.set(nodes.wordmarkScroll, { y: 0, scale: 1, opacity: 1, transformOrigin: "50% 0%" });
  }
  gsap.set(nodes.scene, { scale: 1, opacity: 1, transformOrigin: "50% 100%" });
}
