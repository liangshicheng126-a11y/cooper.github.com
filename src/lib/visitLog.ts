/**
 * Tells the private log (log-admin/, at log.cooperliang.top) which chapters and pages a visit
 * looks at, for how long, and which other sites it goes on to. Visitors stay anonymous: a random
 * number in their own browser tells a second visit from a first one, and nothing else is kept.
 */

const ENDPOINT = process.env.NEXT_PUBLIC_VISIT_LOG_URL ?? "https://log.cooperliang.top/api/hit";
const LIVE_HOSTS = new Set(["cooperliang.top", "www.cooperliang.top"]);
/**
 * Cooper's other sites, which report their own time through log-admin/public/visit.js, and how
 * each takes the visitor's number: after "?", or after "#" where the server refuses every address
 * it does not know (the aquarium answers 403 to any "?"). List a site only once it carries
 * visit.js, which takes the number back out of the address.
 */
const SISTER_SITES = new Map<string, "?" | "#">([
  ["cooper1122.ccwu.cc", "?"],
  ["daeguaqua-site.pages.dev", "#"],
  ["cj-smart-glass.pages.dev", "?"],
  ["seoul-dolsot.pages.dev", "?"],
  ["hz-box.pages.dev", "?"],
  ["burger-azure-rho.vercel.app", "?"],
  ["burger.cooper-github-com.pages.dev", "?"],
]);

/** Works in a folder of this domain, which opens from mainland China more often than other addresses do. */
const WORK_FOLDERS = ["/niuniu/", "/aurora/"];

const VISITOR_KEY = "cooper-log-visitor";
const VISIT_KEY = "cooper-log-visit";
/** Back after a longer break: that is a new visit. */
const VISIT_GAP_MS = 30 * 60_000;
/** Scrolling past a chapter is not looking at it. */
const MIN_VIEW_MS = 1000;
/** Without a move, click, key or scroll for this long, nobody is reading any more. */
const IDLE_MS = 2 * 60_000;
const TICK_MS = 1000;
const REPORT_MS = 15_000;
const MAX_VIEWS = 60;
const MAX_CLICKS = 30;

/** [number, page, start after the visit began, time on screen] — in milliseconds */
type View = [seq: number, page: string, at: number, ms: number];
type Click = [seq: number, page: string, url: string, at: number];

type Visit = {
  id: string;
  startedAt: number;
  seenAt: number;
  referrer: string;
  ms: number;
  nextView: number;
  nextClick: number;
  views: View[];
  clicks: Click[];
  /** Someone moved, tapped, typed or turned the wheel: a person, not a program. */
  touched?: boolean;
};

function randomId(length: number): string {
  const letters = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => letters[n % letters.length]).join("");
}

function readStore(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}

function writeStore(store: () => Storage, key: string, value: string): void {
  try {
    store().setItem(key, value);
  } catch {
    // Storage is blocked or full: this visit still counts, the next one looks new.
  }
}

/** "Do not track me" browsers get a number for this page only. */
function optedOut(): boolean {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

function getVisitor(): string {
  const saved = readStore(() => localStorage, VISITOR_KEY);
  if (saved && /^[a-z0-9]{16}$/.test(saved)) return saved;
  const visitor = randomId(16);
  if (!optedOut()) writeStore(() => localStorage, VISITOR_KEY, visitor);
  return visitor;
}

function isWork(link: HTMLAnchorElement): boolean {
  return LIVE_HOSTS.has(link.hostname) && WORK_FOLDERS.some((folder) => link.pathname.startsWith(folder));
}

/**
 * Hands the visitor's number to one of Cooper's other sites, so the log can tell that the person
 * who clicked here is the one who stayed there. The link is put back right after the click, and the
 * other site takes the number out of its address.
 */
function carryVisitor(link: HTMLAnchorElement, visitor: string): void {
  const mark = isWork(link) ? "?" : SISTER_SITES.get(link.hostname);
  if (!mark || optedOut()) return;
  const plain = link.getAttribute("href");
  const url = new URL(link.href);
  if (mark === "?") url.searchParams.set("cv", visitor);
  else if (!url.hash) url.hash = `cv=${visitor}`;
  link.href = url.href;
  window.setTimeout(() => {
    if (plain !== null && link.href === url.href) link.setAttribute("href", plain);
  });
}

function getVisit(): Visit {
  const now = Date.now();
  try {
    const saved = JSON.parse(readStore(() => sessionStorage, VISIT_KEY) ?? "null") as Visit | null;
    if (saved && Array.isArray(saved.views) && now - saved.seenAt < VISIT_GAP_MS) return saved;
  } catch {
    // Unreadable: start over.
  }
  return {
    id: randomId(20),
    startedAt: now,
    seenAt: now,
    referrer: document.referrer,
    ms: 0,
    nextView: 1,
    nextClick: 1,
    views: [],
    clicks: [],
  };
}

function shouldLog(): boolean {
  if (navigator.webdriver) return false;
  return process.env.NEXT_PUBLIC_VISIT_LOG_URL !== undefined || LIVE_HOSTS.has(window.location.hostname);
}

/** Address path → page name: "/portfolio/p2/" → "portfolio/p2". */
export function pageForPathname(pathname: string): string {
  return pathname.split("/").filter(Boolean).join("/").toLowerCase() || "home";
}

export type VisitLog = {
  /** The visitor is now looking at this page or chapter. */
  show(page: string): void;
  stop(): void;
};

export function startVisitLog(): VisitLog | null {
  if (typeof window === "undefined" || !shouldLog()) return null;

  const visitor = getVisitor();
  let visit = getVisit();
  let page: string | null = null;
  let pageAt = 0;
  let pageMs = 0;
  let view: View | null = null;
  let lastTick = performance.now();
  let lastActive = performance.now();
  let sinceReport = 0;

  const elapsed = () => Date.now() - visit.startedAt;

  /**
   * Adds the time since the last look at the clock, if someone was really watching.
   * `leaving`: the page is going away right now, so its last stretch still counts, and a
   * visitor who leaves within a second still leaves one page behind.
   */
  const count = (leaving = false) => {
    const now = performance.now();
    // Timers sleep with the device, so one step never counts for more than two ticks.
    const step = Math.min(now - lastTick, TICK_MS * 2);
    lastTick = now;
    const watching = now - lastActive < IDLE_MS || document.activeElement?.tagName === "IFRAME";
    if (page === null || !(leaving || document.visibilityState === "visible") || !watching) return;
    pageMs += step;
    visit.ms += step;
    sinceReport += step;
    if (!view && (pageMs >= MIN_VIEW_MS || (leaving && visit.views.length === 0))) {
      const last = visit.views.at(-1);
      if (last?.[1] === page) {
        view = last;
        pageMs += last[3];
      } else {
        view = [visit.nextView++, page, pageAt, 0];
        visit.views = [...visit.views, view].slice(-MAX_VIEWS);
      }
    }
    if (view) view[3] = Math.round(pageMs);
  };

  const report = () => {
    sinceReport = 0;
    visit.seenAt = Date.now();
    writeStore(() => sessionStorage, VISIT_KEY, JSON.stringify(visit));
    if (visit.views.length === 0) return;
    const body = JSON.stringify({
      v: visit.id,
      u: visitor,
      e: elapsed(),
      m: Math.round(visit.ms),
      r: visit.referrer,
      l: navigator.language,
      t: navigator.maxTouchPoints,
      h: visit.touched ? 1 : 0,
      p: visit.views,
      c: visit.clicks,
    });
    // Plain text needs no permission round trip, and a beacon still leaves while the page closes.
    if (navigator.sendBeacon?.(ENDPOINT, body)) return;
    fetch(ENDPOINT, { method: "POST", body, mode: "no-cors", credentials: "include", keepalive: true }).catch(() => {});
  };

  const show = (next: string) => {
    if (next === page) return;
    count();
    const changed = view !== null;
    page = next;
    pageAt = elapsed();
    pageMs = 0;
    view = null;
    if (changed) report();
  };

  const tick = () => {
    const isNew = view === null;
    count();
    if ((isNew && view !== null) || sinceReport >= REPORT_MS) report();
  };

  const onActive = (event?: Event) => {
    lastActive = performance.now();
    // A page can scroll itself, so scrolling alone does not prove a person.
    if (event?.isTrusted && event.type !== "scroll") visit.touched = true;
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      count(true);
      report();
      return;
    }
    onActive();
    lastTick = performance.now();
    if (Date.now() - visit.seenAt < VISIT_GAP_MS) return;
    visit = { ...getVisit(), referrer: "" };
    pageAt = 0;
    pageMs = 0;
    view = null;
  };

  const onPageHide = () => {
    count(document.visibilityState === "visible");
    report();
  };

  const onClick = (event: MouseEvent) => {
    // A cover that only turns the deck cancels its own link.
    if (event.defaultPrevented || event.button > 1 || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || page === null) return;
    const isWeb = /^https?:$/.test(link.protocol);
    const isOwnPage = (LIVE_HOSTS.has(link.hostname) || link.host === window.location.host) && !isWork(link);
    if (isWeb ? isOwnPage : !/^(mailto|tel):$/.test(link.protocol)) return;
    count();
    // Addresses can carry private tokens after "?", so only the plain address is sent.
    const url = isWeb ? `${link.origin}${link.pathname}` : link.protocol;
    visit.clicks = [...visit.clicks, [visit.nextClick++, page, url, elapsed()] as Click].slice(-MAX_CLICKS);
    report();
    if (isWeb) carryVisitor(link, visitor);
  };

  const timer = window.setInterval(tick, TICK_MS);
  const signs = ["pointermove", "pointerdown", "keydown", "scroll", "wheel", "touchmove"] as const;
  signs.forEach((type) => window.addEventListener(type, onActive, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  // On window, after the page's own handlers, so a cancelled click is known to be cancelled.
  window.addEventListener("click", onClick);
  window.addEventListener("auxclick", onClick);

  return {
    show,
    stop() {
      window.clearInterval(timer);
      signs.forEach((type) => window.removeEventListener(type, onActive, { capture: true }));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("click", onClick);
      window.removeEventListener("auxclick", onClick);
    },
  };
}
