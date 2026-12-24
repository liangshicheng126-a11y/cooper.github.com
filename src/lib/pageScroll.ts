import type Lenis from "lenis";

/** One place to scroll the page: through Lenis on desktop, natively on touch screens. */

const NAV_SCROLL_SECONDS = 0.8;
const QUICK_SCROLL_SECONDS = 0.45;

let activeLenis: Lenis | null = null;

export function registerLenis(lenis: Lenis | null): void {
  activeLenis = lenis;
}

/** Layout position from the top of the document; entrance transforms don't affect it. */
function getDocumentTop(element: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

/** Scroll offset that shows the element below the fixed navigation bar. */
export function getScrollTargetFor(element: HTMLElement): number {
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, getDocumentTop(element) - margin));
}

/** Scroll offset that shows a portfolio work fully dealt (see CardDealSection). */
export function getScrollTargetForWork(slot: HTMLElement): number {
  const deal = slot.closest<HTMLElement>("[data-mode]");
  if (deal?.dataset.mode === "pinned") {
    // The end of the pinned stretch: all four cards have landed and fill the screen.
    return getDocumentTop(deal) + deal.offsetHeight - window.innerHeight;
  }
  return Math.max(0, getDocumentTop(slot) - (window.innerHeight - slot.offsetHeight) / 2);
}

/** Where the page is heading: ahead of `scrollY` while a wheel glide is still running. */
export function getScrollGoal(): number {
  return activeLenis ? activeLenis.targetScroll : window.scrollY;
}

type ScrollPageOptions = {
  instant?: boolean;
  /** Leaves at full speed and lands sooner: for a move that answers the wheel directly. */
  quick?: boolean;
};

export function scrollPageTo(top: number, { instant = false, quick = false }: ScrollPageOptions = {}): void {
  if (activeLenis) {
    activeLenis.resize();
    activeLenis.scrollTo(
      top,
      instant
        ? { immediate: true, force: true }
        : {
            duration: quick ? QUICK_SCROLL_SECONDS : NAV_SCROLL_SECONDS,
            easing: quick
              ? (t: number) => 1 - (1 - t) ** 3
              : (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
            force: true,
          },
    );
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: instant || reduced ? "instant" : "smooth" });
}

/** Puts the page somewhere else in the same frame. Cheap enough to call for every wheel event. */
export function jumpPageTo(top: number): void {
  if (activeLenis) activeLenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: "instant" });
}
