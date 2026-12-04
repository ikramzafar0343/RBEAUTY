/** Hero motion tuning shared by the intro timeline, scroll progress and the hook. */
export const FONT_DEADLINE_MS = 800;
export const SCROLL_DISTANCE = 700;
export const PIN_DISTANCE = 400;
export const INTERRUPT_SCROLL_PX = 8;
export const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);

export type HeroNodes = {
  root: HTMLElement;
  hero: HTMLElement;
  scrollWrap: HTMLElement;
  panel: HTMLElement;
  scene: HTMLElement;
  backdrop: HTMLElement | null;
  introAnchor: HTMLElement | null;
  introMotion: HTMLElement | null;
  introType: HTMLElement | null;
  wordmarkScroll: HTMLElement | null;
  wordmarkReveal: HTMLElement | null;
  subjectReveal: HTMLElement | null;
};

export function queryHero(root: HTMLElement): HeroNodes | null {
  const hero = root.querySelector(".home-hero");
  const scrollWrap = root.querySelector(".home-hero-scroll");
  const panel = root.querySelector(".home-hero-panel");
  const scene = root.querySelector(".home-hero-scene");
  if (
    !(hero instanceof HTMLElement) ||
    !(scrollWrap instanceof HTMLElement) ||
    !(panel instanceof HTMLElement) ||
    !(scene instanceof HTMLElement)
  ) {
    return null;
  }
  const backdrop = root.querySelector(".home-hero-backdrop-intro");
  const introAnchor = root.querySelector(".home-hero-intro-anchor");
  const introMotion = root.querySelector(".home-hero-intro-motion");
  const introType = root.querySelector(".home-hero-intro-type");
  const wordmarkScroll = root.querySelector(".home-hero-wordmark-scroll");
  const wordmarkReveal = root.querySelector(".home-hero-wordmark-reveal");
  const subjectReveal = root.querySelector(".home-hero-subject-reveal");
  return {
    root,
    hero,
    scrollWrap,
    panel,
    scene,
    backdrop: backdrop instanceof HTMLElement ? backdrop : null,
    introAnchor: introAnchor instanceof HTMLElement ? introAnchor : null,
    introMotion: introMotion instanceof HTMLElement ? introMotion : null,
    introType: introType instanceof HTMLElement ? introType : null,
    wordmarkScroll: wordmarkScroll instanceof HTMLElement ? wordmarkScroll : null,
    wordmarkReveal: wordmarkReveal instanceof HTMLElement ? wordmarkReveal : null,
    subjectReveal: subjectReveal instanceof HTMLElement ? subjectReveal : null,
  };
}

export function waitForFonts(ms: number): Promise<"ready" | "timeout"> {
  if (!document.fonts) {
    return Promise.resolve("ready");
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: "ready" | "timeout") => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish("timeout"), ms);
    void document.fonts.ready.then(() => finish("ready"));
  });
}
