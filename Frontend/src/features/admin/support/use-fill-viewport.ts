"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

/** Never shrink below this, so tiny or zoomed screens scroll the page instead of crushing the chat. */
const MIN_HEIGHT = 360;

/** Space the page lays out under `element`: each ancestor's bottom padding and border, plus later siblings. */
function spaceBelow(element: HTMLElement): number {
  let total = parseFloat(getComputedStyle(element).marginBottom) || 0;
  for (let node: HTMLElement = element; node.parentElement && node !== document.body; node = node.parentElement) {
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
      if (next instanceof HTMLElement) {
        total += next.offsetHeight;
      }
    }
    const style = getComputedStyle(node.parentElement);
    total += (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderBottomWidth) || 0);
  }
  return total;
}

/**
 * Height that makes an element reach exactly to the bottom of the viewport from where it sits on
 * the page, so a chat inside it keeps its reply box on screen and only the messages scroll.
 */
export function useFillViewport<T extends HTMLElement>(): [RefObject<T | null>, number | null] {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const top = element.getBoundingClientRect().top + window.scrollY;
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      setHeight(Math.max(MIN_HEIGHT, Math.floor(viewport - top - spaceBelow(element))));
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  return [ref, height];
}
