/** The five chapters of the one-page home, in scroll order. Each id is also the element id and URL hash. */
export const PAGE_SECTION_IDS = ["home", "portfolio", "about", "xiaocoo", "contact"] as const;

export type PageSectionId = (typeof PAGE_SECTION_IDS)[number];

/** Link to a chapter; it works from every page, because the long page lives at "/". */
export function sectionHref(id: PageSectionId): string {
  return id === "home" ? "/" : `/#${id}`;
}

/** Which chapter a separate page belongs to, e.g. /portfolio/p1 → portfolio. */
export function sectionForPathname(pathname: string): PageSectionId {
  const first = pathname.split("/").filter(Boolean)[0];
  return PAGE_SECTION_IDS.find((id) => id === first) ?? "home";
}

/** Set by the early head script when the page was opened on a chapter link. */
type WindowWithStartHash = Window & { __cooperStartHash?: string };

/**
 * Runs in <head>, before the page exists: remembers which chapter the address names and
 * takes the hash off for a moment. The chapters only get their height after hydration, so
 * the browser's own jump would start a smooth scroll to the wrong place; the page jumps
 * there itself once it is ready, and puts the hash back.
 */
export function getStartHashScript(): string {
  const names = PAGE_SECTION_IDS.filter((id) => id !== "home").join("|");
  return `
try {
  if (/^#(${names})(-project-\\w+)?$/.test(location.hash)) {
    window.__cooperStartHash = location.hash.slice(1);
    history.replaceState(history.state, "", location.pathname + location.search);
  }
} catch (e) {}
`.trim();
}

/** The chapter (or work) to open first; a remembered hash is used once. */
export function takeStartHash(): string {
  const scope = window as WindowWithStartHash;
  const remembered = scope.__cooperStartHash;
  scope.__cooperStartHash = undefined;
  return remembered ?? decodeURIComponent(window.location.hash.slice(1));
}
