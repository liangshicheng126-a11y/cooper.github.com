"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { EASE_OUT_EXPO, MOTION_V2_ENABLED } from "@/lib/motion";

/**
 * Poster entrance: each poster is unveiled by a bottom-up "curtain" wipe while
 * the artwork inside settles from a slight zoom, like a print sliding into a frame.
 *
 * - Posters reveal when they scroll into view, in reading order
 *   (top to bottom, left to right), 80ms apart.
 * - Waits briefly for the image to load, so the wipe never unveils an empty box.
 * - Plays once per poster; a masonry re-layout (resize) doesn't replay it.
 * - Reduced motion: a short opacity fade only.
 */

const ITEM_SELECTOR = ".masonry-item";
const STAGGER_S = 0.08;
const WIPE_S = 0.9;
const SETTLE_S = 1.2;
const START_ZOOM = 1.12;
const LIFT_PX = 24;
const IMAGE_WAIT_MS = 1200;

function imageReady(item: Element): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    const check = () => {
      const img = item.querySelector("img");
      if ((img && img.complete) || performance.now() - started > IMAGE_WAIT_MS) {
        resolve();
        return;
      }
      window.setTimeout(check, 50);
    };
    check();
  });
}

export default function PosterReveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const root = ref.current;
    if (!root || !MOTION_V2_ENABLED || typeof IntersectionObserver === "undefined") return;

    const revealedKeys = new Set<string>();
    const seen = new WeakSet<Element>();
    const keyOf = (el: Element) => el.getAttribute("data-reveal-key") ?? "";

    const show = (el: HTMLElement) => {
      gsap.set(el, { clearProps: "clipPath,opacity,transform,willChange" });
      const inner = el.firstElementChild as HTMLElement | null;
      if (inner) gsap.set(inner, { clearProps: "transform,willChange" });
    };

    const reveal = (el: HTMLElement, delay: number) => {
      const inner = el.firstElementChild as HTMLElement | null;
      if (reduced) {
        gsap.to(el, { opacity: 1, duration: 0.4, delay, ease: "none", onComplete: () => show(el) });
        return;
      }
      // The clip is applied only now: on an ancestor it would stop the lazy
      // image from loading, so posters wait hidden by opacity until then.
      const tl = gsap.timeline({ delay, onComplete: () => show(el) });
      tl.set(el, { opacity: 1, clipPath: "inset(100% 0% 0% 0%)" }, 0);
      tl.to(
        el,
        { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: WIPE_S, ease: EASE_OUT_EXPO },
        0,
      );
      if (inner) tl.to(inner, { scale: 1, duration: SETTLE_S, ease: EASE_OUT_EXPO }, 0);
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => {
            const ra = a.getBoundingClientRect();
            const rb = b.getBoundingClientRect();
            return Math.abs(ra.top - rb.top) > 24 ? ra.top - rb.top : ra.left - rb.left;
          });
        const batchStart = performance.now();
        entering.forEach((el, order) => {
          io.unobserve(el);
          revealedKeys.add(keyOf(el));
          imageReady(el).then(() => {
            const waited = (performance.now() - batchStart) / 1000;
            reveal(el, Math.max(0, order * STAGGER_S - waited));
          });
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );

    const prime = () => {
      root.querySelectorAll<HTMLElement>(ITEM_SELECTOR).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (revealedKeys.has(keyOf(el))) return; // already played before a re-layout
        const inner = el.firstElementChild as HTMLElement | null;
        if (reduced) {
          gsap.set(el, { opacity: 0 });
        } else {
          gsap.set(el, { opacity: 0, y: LIFT_PX, willChange: "clip-path, transform" });
          if (inner) gsap.set(inner, { scale: START_ZOOM, transformOrigin: "50% 60%", willChange: "transform" });
        }
        io.observe(el);
      });
    };

    prime();
    // The masonry re-mounts its items when the column count changes.
    const mo = new MutationObserver(prime);
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      root.querySelectorAll<HTMLElement>(ITEM_SELECTOR).forEach((el) => {
        gsap.killTweensOf(el);
        if (el.firstElementChild) gsap.killTweensOf(el.firstElementChild);
        show(el);
      });
    };
  }, [reduced]);

  return <div ref={ref}>{children}</div>;
}
