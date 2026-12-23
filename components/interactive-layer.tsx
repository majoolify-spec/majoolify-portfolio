"use client";

import { useEffect } from "react";

/** Drives the header's scroll progress bar. */
export function InteractiveLayer() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const pointerMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!pointerMedia.matches || reducedMotionMedia.matches) {
      return;
    }

    const root = document.documentElement;
    let scrollRaf = 0;

    const applyScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? window.scrollY / max : 0;
      root.style.setProperty("--scroll-progress", progress.toFixed(4));
      scrollRaf = 0;
    };

    const updateScroll = () => {
      if (scrollRaf !== 0) {
        return;
      }
      scrollRaf = window.requestAnimationFrame(applyScroll);
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.cancelAnimationFrame(scrollRaf);
    };
  }, []);

  return null;
}
