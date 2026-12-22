"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { registerLenis } from "@/lib/pageScroll";

/**
 * Site-wide smooth wheel scrolling (Lenis), in the spirit of theneue.academy:
 * every frame the page travels 10% of the remaining distance, so wheel ticks
 * blend into one eased glide instead of discrete jumps.
 *
 * - Desktop mouse / trackpad only: touch devices keep their native inertia.
 * - Off when the visitor asks for reduced motion.
 * - Driven by GSAP's ticker so every ScrollTrigger animation stays in sync.
 * - Pauses while the page is scroll-locked (opening intro, menus) and leaves
 *   dialogs and inner scroll areas to native scrolling.
 */
export default function SmoothScroll() {
  const reduced = usePrefersReducedMotion();
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (reduced) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1,
      smoothWheel: true,
      autoRaf: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      prevent: (node) => node.getAttribute?.("aria-modal") === "true",
    });
    lenisRef.current = lenis;
    registerLenis(lenis);

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Follow the existing body scroll locks (intro, mobile menu, sidebar).
    const syncLock = () => {
      if (document.body.style.overflow === "hidden") lenis.stop();
      else lenis.start();
    };
    syncLock();
    const observer = new MutationObserver(syncLock);
    observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      registerLenis(null);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduced]);

  // After a route change, drop any leftover glide and re-measure the new page.
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    const id = requestAnimationFrame(() => {
      lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      lenis.resize();
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
