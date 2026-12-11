"use client";

import { type RefObject, useEffect, useState } from "react";

/*
 * Plays a stacked-alpha MP4 (colour in the top half, matte in the bottom half) into a
 * canvas. The video decodes on the hardware decoder and a WebGL shader recombines the
 * halves, so a transparent cutout costs no per-frame CPU work, including on iOS Safari,
 * which has no video format with an alpha channel.
 */
import { createResources } from "@/components/media/stacked-alpha-gl";
import { toMediaUrl } from "@/lib/media-src";

const GESTURES = ["pointerdown", "touchstart", "keydown"] as const;

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export type StackedAlphaPlayerOptions = {
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  /** Playback pauses while this element is off screen. */
  viewport: Element;
  src: string;
  onFirstFrame: () => void;
  onUnavailable: () => void;
};

/** Starts playback into the canvas; returns a cleanup function. */
export function attachStackedAlphaPlayer(options: StackedAlphaPlayerOptions): () => void {
  const { canvas, viewport, src } = options;
  const video = options.video as FrameCallbackVideo;
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  let resources = gl && !gl.isContextLost() ? createResources(gl) : null;
  if (!gl || (!resources && !gl.isContextLost())) {
    options.onUnavailable();
    return () => undefined;
  }

  let disposed = false;
  let onScreen = true;
  let pageVisible = !document.hidden;
  let firstFrameShown = false;
  let waitingForGesture = false;
  let frameHandle = 0;
  let frameKind: "video" | "animation" | null = null;
  let lastDrawnTime = -1;

  const draw = () => {
    if (!resources || gl.isContextLost() || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const width = video.videoWidth;
    const fullHeight = video.videoHeight;
    const height = Math.floor(fullHeight / 2);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const halfTexel = 0.5 / fullHeight;
    gl.uniform2f(resources.colorRows, 0.5 + halfTexel, 1 - halfTexel);
    gl.uniform2f(resources.alphaRows, halfTexel, 0.5 - halfTexel);
    gl.bindTexture(gl.TEXTURE_2D, resources.texture);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    } catch {
      options.onUnavailable();
      return;
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    lastDrawnTime = video.currentTime;
    if (!firstFrameShown) {
      firstFrameShown = true;
      options.onFirstFrame();
    }
  };

  const cancelFrame = () => {
    if (frameKind === "video") video.cancelVideoFrameCallback?.(frameHandle);
    if (frameKind === "animation") window.cancelAnimationFrame(frameHandle);
    frameKind = null;
  };

  const scheduleFrame = () => {
    if (disposed || frameKind || video.paused) return;
    if (video.requestVideoFrameCallback) {
      frameKind = "video";
      frameHandle = video.requestVideoFrameCallback(() => {
        frameKind = null;
        draw();
        scheduleFrame();
      });
      return;
    }
    frameKind = "animation";
    frameHandle = window.requestAnimationFrame(() => {
      frameKind = null;
      if (video.currentTime !== lastDrawnTime) draw();
      scheduleFrame();
    });
  };

  const stopWaitingForGesture = () => {
    if (!waitingForGesture) return;
    waitingForGesture = false;
    for (const type of GESTURES) window.removeEventListener(type, onGesture, true);
  };

  const sync = () => {
    if (disposed) return;
    if (!onScreen || !pageVisible) {
      if (!video.paused) video.pause();
      return;
    }
    if (!video.paused) return;
    video.play().catch((error: unknown) => {
      // Autoplay refused (iOS Low Power Mode, data saver): the poster stays until a tap.
      if (!disposed && error instanceof DOMException && error.name === "NotAllowedError" && !waitingForGesture) {
        waitingForGesture = true;
        for (const type of GESTURES) window.addEventListener(type, onGesture, { capture: true, passive: true });
      }
    });
  };

  function onGesture() {
    stopWaitingForGesture();
    sync();
  }

  const onLoaded = () => {
    draw();
    sync();
  };
  const onPlay = () => scheduleFrame();
  const onPause = () => cancelFrame();
  const onError = () => options.onUnavailable();
  const onVisibility = () => {
    pageVisible = !document.hidden;
    sync();
  };
  const onContextLost = (event: Event) => {
    event.preventDefault();
    cancelFrame();
    resources = null;
  };
  const onContextRestored = () => {
    resources = createResources(gl);
    draw();
    scheduleFrame();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((entry) => entry.isIntersecting);
      sync();
    },
    { rootMargin: "160px 0px" },
  );

  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.addEventListener("loadeddata", onLoaded);
  video.addEventListener("play", onPlay);
  video.addEventListener("pause", onPause);
  video.addEventListener("error", onError);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  observer.observe(viewport);
  if (video.getAttribute("src") !== src) {
    video.src = src;
  } else if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    onLoaded();
  }

  return () => {
    disposed = true;
    cancelFrame();
    stopWaitingForGesture();
    observer.disconnect();
    video.removeEventListener("loadeddata", onLoaded);
    video.removeEventListener("play", onPlay);
    video.removeEventListener("pause", onPause);
    video.removeEventListener("error", onError);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    video.pause();
    // The context belongs to the canvas and is reused if this effect runs again.
    if (resources && !gl.isContextLost()) {
      gl.deleteTexture(resources.texture);
      gl.deleteBuffer(resources.buffer);
      gl.deleteProgram(resources.program);
    }
    resources = null;
  };
}

export type StackedAlphaSources = {
  src: string;
  /** Lighter render for phone-sized screens and data saver. */
  mobileSrc?: string;
};

function chooseSource({ src, mobileSrc }: StackedAlphaSources): string {
  if (!mobileSrc) return src;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return window.matchMedia("(max-width: 767px)").matches || connection?.saveData ? mobileSrc : src;
}

/**
 * Runs the player on the given elements. `live` turns true once the first frame is on the
 * canvas; it stays false (poster only) for reduced motion or when WebGL/video fails.
 */
export function useStackedAlphaPlayer(
  sources: StackedAlphaSources | null,
  refs: {
    video: RefObject<HTMLVideoElement | null>;
    canvas: RefObject<HTMLCanvasElement | null>;
    viewport: RefObject<Element | null>;
  },
): boolean {
  const [live, setLive] = useState(false);
  const src = sources?.src ?? "";
  const mobileSrc = sources?.mobileSrc ?? "";

  useEffect(() => {
    const video = refs.video.current;
    const canvas = refs.canvas.current;
    const viewport = refs.viewport.current;
    if (!src || !video || !canvas || !viewport) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return attachStackedAlphaPlayer({
      video,
      canvas,
      viewport,
      src: toMediaUrl(chooseSource({ src, mobileSrc })),
      onFirstFrame: () => setLive(true),
      onUnavailable: () => setLive(false),
    });
  }, [src, mobileSrc, refs.video, refs.canvas, refs.viewport]);

  return live;
}
