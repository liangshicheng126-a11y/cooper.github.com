import { useSyncExternalStore, type MouseEvent } from "react";
import { getScrollTargetFor, getScrollTargetForWork, scrollPageTo } from "@/lib/pageScroll";
import { PAGE_SECTION_IDS, takeStartHash, type PageSectionId } from "@/lib/pageSections";

/**
 * Tracks which chapter of the long page is on screen. The header reads it, the page
 * writes it, and both live in different React trees, so it is a small external store.
 */

/** A chapter counts as current once its top passes this share of the screen height. */
const PROBE_RATIO = 0.4;

let activeSection: PageSectionId = "home";
/** Set while a navigation click is scrolling, so the highlight goes straight to the target. */
let navigationTarget: PageSectionId | null = null;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
/** Where the visitor was on the long page, so Back from a project returns to the same spot. */
let lastScrollY = 0;
/** Where the current chapter sits on screen, so a language switch keeps the visitor's place. */
let activeOffset = 0;
let lastHistoryMove = Number.NEGATIVE_INFINITY;
const listeners = new Set<() => void>();

function setActiveSection(id: PageSectionId): void {
  if (id === activeSection) return;
  activeSection = id;
  listeners.forEach((listener) => listener());
}

const ADDRESS_DELAY_MS = 250;
let addressTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Keep the address in step, so a refresh or a shared link opens the same chapter.
 * Only once the page rests: changing the address mid-scroll can make a phone's toolbar jump.
 */
function syncAddressWhenStill(): void {
  if (addressTimer) clearTimeout(addressTimer);
  addressTimer = setTimeout(() => {
    addressTimer = undefined;
    const { pathname, search, hash } = window.location;
    const nextHash = activeSection === "home" ? "" : `#${activeSection}`;
    if (hash === nextHash) return;
    window.history.replaceState(window.history.state, "", `${pathname}${search}${nextHash}`);
  }, ADDRESS_DELAY_MS);
}

function measureActiveSection(): PageSectionId {
  const atBottom =
    window.scrollY > 0 &&
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  if (atBottom) return PAGE_SECTION_IDS[PAGE_SECTION_IDS.length - 1];

  const probe = window.innerHeight * PROBE_RATIO;
  let current: PageSectionId = PAGE_SECTION_IDS[0];
  for (const id of PAGE_SECTION_IDS) {
    const element = document.getElementById(id);
    if (element && element.getBoundingClientRect().top <= probe) current = id;
  }
  return current;
}

function updateFromScroll(): void {
  if (navigationTarget) return;
  const id = measureActiveSection();
  setActiveSection(id);
  syncAddressWhenStill();
  activeOffset = document.getElementById(id)?.getBoundingClientRect().top ?? 0;
}

/** Text lengths differ per language: put the current chapter back where it was on screen. */
export function keepPlaceAfterReflow(): void {
  const element = document.getElementById(activeSection);
  if (!element || navigationTarget || activeSection === PAGE_SECTION_IDS[0]) return;
  const shift = element.getBoundingClientRect().top - activeOffset;
  if (Math.abs(shift) > 1) scrollPageTo(window.scrollY + shift, { instant: true });
}

function releaseNavigation(): void {
  if (settleTimer) clearTimeout(settleTimer);
  settleTimer = undefined;
  if (!navigationTarget) return;
  navigationTarget = null;
  updateFromScroll();
}

/** The click-scroll is over once the page has been still for a moment. */
function waitForSettle(): void {
  if (settleTimer) clearTimeout(settleTimer);
  settleTimer = setTimeout(releaseNavigation, 180);
}

/** Start following the scroll position; returns a cleanup function. */
export function startSectionSpy(): () => void {
  // The store outlives the page: forget the chapter from the previous visit.
  setActiveSection(PAGE_SECTION_IDS[0]);
  let frame = 0;
  const onScroll = () => {
    lastScrollY = window.scrollY;
    if (navigationTarget) waitForSettle();
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      updateFromScroll();
    });
  };
  // The visitor takes over during a click-scroll: follow their own position again.
  const onTakeOver = () => releaseNavigation();

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("wheel", onTakeOver, { passive: true });
  window.addEventListener("touchmove", onTakeOver, { passive: true });

  return () => {
    if (frame) cancelAnimationFrame(frame);
    if (settleTimer) clearTimeout(settleTimer);
    if (addressTimer) clearTimeout(addressTimer);
    navigationTarget = null;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    window.removeEventListener("wheel", onTakeOver);
    window.removeEventListener("touchmove", onTakeOver);
  };
}

/** Scroll to a chapter. Returns false when the long page isn't on screen. */
export function goToSection(
  id: PageSectionId,
  { instant = false, focus = false, top }: { instant?: boolean; focus?: boolean; top?: number } = {},
): boolean {
  const element = document.getElementById(id);
  if (!element) return false;
  navigationTarget = id;
  setActiveSection(id);
  syncAddressWhenStill();
  scrollPageTo(top ?? (id === "home" ? 0 : getScrollTargetFor(element)), { instant });
  if (focus) element.focus({ preventScroll: true });
  waitForSettle();
  return true;
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    lastHistoryMove = performance.now();
  });
}

const HISTORY_MOVE_WINDOW_MS = 2000;
const HOLD_START_POSITION_MS = 1200;

/**
 * Open the long page where the visitor expects: the spot they left when they come Back
 * from a project, or the chapter named in the address. The position is held briefly
 * while fonts and images settle, and let go as soon as the visitor moves.
 */
export function openAtStartPosition(): (() => void) | undefined {
  const hash = takeStartHash();
  const cameBack = performance.now() - lastHistoryMove < HISTORY_MOVE_WINDOW_MS;
  const returnTo = cameBack && lastScrollY > 0 ? lastScrollY : null;
  const section = PAGE_SECTION_IDS.find((id) => id === hash);
  const work = section ? null : document.getElementById(hash);
  if (returnTo === null && !section && !work) return undefined;
  // The jump happens here; without the work's hash the card section doesn't start its own.
  if (work) {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", `${pathname}${search}#portfolio`);
  }

  const place = () => {
    if (returnTo !== null) scrollPageTo(returnTo, { instant: true });
    else if (section) goToSection(section, { instant: true });
    else if (work) goToSection("portfolio", { instant: true, top: getScrollTargetForWork(work) });
  };

  let holding = true;
  const observer = new ResizeObserver(() => place());
  const timers = [setTimeout(place, 100), setTimeout(() => release(), HOLD_START_POSITION_MS)];
  const interruptions = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const release = () => {
    if (!holding) return;
    holding = false;
    observer.disconnect();
    timers.forEach(clearTimeout);
    interruptions.forEach((type) => window.removeEventListener(type, release));
  };
  interruptions.forEach((type) => window.addEventListener(type, release, { passive: true }));

  place();
  observer.observe(document.body);
  return release;
}

/** Whether a click should scroll in place; clicks that open a new tab, or other pages, stay normal links. */
export function isSectionClick(event: MouseEvent<HTMLAnchorElement>, id: PageSectionId): boolean {
  const opensElsewhere =
    event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  return !event.defaultPrevented && !opensElsewhere && document.getElementById(id) !== null;
}

/** Click handler for links to a chapter. */
export function handleSectionLinkClick(event: MouseEvent<HTMLAnchorElement>, id: PageSectionId): boolean {
  if (!isSectionClick(event, id)) return false;
  event.preventDefault();
  // The focus moves along, so Tab continues in the chapter instead of back in the menu.
  return goToSection(id, { focus: true });
}

/** Click handler for links to one work: scrolls to the portfolio with that card on screen. */
export function handleWorkLinkClick(event: MouseEvent<HTMLAnchorElement>, workId: string): boolean {
  const slot = document.getElementById(`portfolio-project-${workId}`);
  if (!slot || !isSectionClick(event, "portfolio")) return false;
  event.preventDefault();
  return goToSection("portfolio", { top: getScrollTargetForWork(slot) });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActiveSection(): PageSectionId {
  return useSyncExternalStore(
    subscribe,
    () => activeSection,
    () => PAGE_SECTION_IDS[0],
  );
}
