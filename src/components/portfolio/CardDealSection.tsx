"use client";

/**
 * CardDealSection — the four portfolio works dealt into a 2×2 grid as the
 * visitor scrolls. The idea follows ReactHive's "Card Deal" (MIT); this is
 * our own rebuild for the nocturnal site: cover photos, indigo light, links.
 *
 * Self-contained on purpose: drop it on /portfolio/ or into a long one-page
 * layout. It brings its own heading, styles and scroll logic.
 *
 * Modes
 * - "pinned"  (≥768px): the section pins for a few screens; the heading lifts
 *   away and each card rises from a lower corner, edge-on, then flattens into
 *   its cell. The light behind the grid grows with every card.
 * - "column"  (<768px): one column; each card deals itself once when it comes
 *   into view. Phones scroll on their own thread, so a card tied to the scroll
 *   position lags a frame behind the finger and shakes; a CSS transition doesn't.
 * - "static"  (reduced motion): plain grid, short fade only.
 */

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { subscribeToMediaQuery } from "@/lib/mediaQuery";
import styles from "./CardDealSection.module.css";

export interface DealWork {
  id: string;
  title: string;
  imgSrc: string;
  icon: React.ReactNode;
  href: string;
  linkLabel: string;
}

type DealMode = "pinned" | "column" | "static";

interface CardDealSectionProps {
  heading: string;
  description?: string;
  works: DealWork[];
  /** Use "h1" when the section is the page's main heading. */
  headingLevel?: "h1" | "h2";
  /** Pull the pinned stage up under the fixed site header (page top only). */
  bleedTop?: boolean;
  id?: string;
  className?: string;
}

const DESKTOP_QUERY = "(min-width: 768px)";
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

// Pinned timeline, as fractions of the pinned scroll distance.
const HEADING_END = 0.1;
const DEAL_START = 0.06;
const DEAL_STEP = 0.18;
const DEAL_DURATION = 0.36;
/** A flying card takes clicks from here on, when it is about a fifth faded in. */
const CLICKABLE_FROM = 0.03;
const LANDED_PROGRESS = DEAL_START + DEAL_STEP * 3 + DEAL_DURATION; // ≈ 0.96

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

function readMode(): DealMode {
  if (typeof window === "undefined") return "static";
  if (window.matchMedia(REDUCED_QUERY).matches) return "static";
  return window.matchMedia(DESKTOP_QUERY).matches ? "pinned" : "column";
}

function useDealMode(): DealMode {
  const [mode, setMode] = React.useState<DealMode>(readMode);

  React.useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const reduced = window.matchMedia(REDUCED_QUERY);
    const sync = () => setMode(readMode());
    sync();
    const offDesktop = subscribeToMediaQuery(desktop, sync);
    const offReduced = subscribeToMediaQuery(reduced, sync);
    return () => {
      offDesktop();
      offReduced();
    };
  }, []);

  return mode;
}

/**
 * A column card is dealt once its slot is this far above the bottom edge. The
 * open top edge also catches cards a jump has already carried the visitor past.
 */
const COLUMN_DEAL_MARGIN = "100000px 0px -12% 0px";

/** Where a card starts before it is dealt: low, off to one side, near edge-on. */
function flightTransform(t: number, side: -1 | 1) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const travel = 1 - easeOutCubic(t);
  const twist = 1 - easeOutQuart(t);

  const dx = side * vw * 0.3 * travel;
  const dy = vh * 0.82 * travel;
  const rotZ = -side * 30 * twist;
  const rotY = side * 72 * twist;
  const rotX = 38 * twist;
  const skew = side * 7 * twist;
  const scale = 0.88 + 0.12 * (1 - travel);

  return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) skewY(${skew.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
}

export default function CardDealSection({
  heading,
  description,
  works,
  headingLevel = "h2",
  bleedTop = false,
  id,
  className,
}: CardDealSectionProps) {
  const mode = useDealMode();
  const trackRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLDivElement>(null);
  const glowRef = React.useRef<HTMLDivElement>(null);
  const slotRefs = React.useRef<(HTMLLIElement | null)[]>([]);
  const cardRefs = React.useRef<(HTMLAnchorElement | null)[]>([]);
  const progressRef = React.useRef(0);

  const Heading = headingLevel;

  // Writes styles straight to the DOM, no React re-render.
  React.useLayoutEffect(() => {
    if (mode === "static") {
      cardRefs.current.forEach((card) => {
        if (!card) return;
        card.style.transform = "";
        card.style.opacity = "";
        card.style.removeProperty("--deal-sheen");
        card.dataset.landed = "true";
      });
      if (glowRef.current) glowRef.current.style.opacity = "";
      if (headingRef.current) {
        headingRef.current.style.opacity = "";
        headingRef.current.style.transform = "";
        headingRef.current.style.filter = "";
      }
      return;
    }

    // Phone: CSS plays the flight (see .column .card); this only says when to start.
    if (mode === "column") {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            const card = cardRefs.current[slotRefs.current.indexOf(entry.target as HTMLLIElement)];
            if (card) card.dataset.landed = "true";
          });
        },
        { rootMargin: COLUMN_DEAL_MARGIN }
      );
      slotRefs.current.forEach((slot) => slot && observer.observe(slot));
      return () => observer.disconnect();
    }

    // Desktop: scroll-linked deal across the pinned stretch.
    let frame = 0;

    const applyCard = (index: number, t: number) => {
      const card = cardRefs.current[index];
      if (!card) return;
      const side: -1 | 1 = index % 2 === 0 ? -1 : 1;
      const landed = t >= 0.999;
      card.style.transform = landed ? "none" : flightTransform(t, side);
      card.style.opacity = String(clamp01(t / 0.14));
      card.style.setProperty("--deal-sheen", (1 - easeOutCubic(t)).toFixed(3));
      card.dataset.landed = landed ? "true" : "false";
      card.dataset.shown = t >= CLICKABLE_FROM ? "true" : "false";
    };

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;

      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const distance = Math.max(1, rect.height - vh);
      const p = clamp01(-rect.top / distance);
      progressRef.current = p;

      let formed = 0;
      works.forEach((_, index) => {
        const t = clamp01((p - (DEAL_START + index * DEAL_STEP)) / DEAL_DURATION);
        formed += t;
        applyCard(index, t);
      });
      formed /= Math.max(1, works.length);

      const h = clamp01(p / HEADING_END);
      const head = headingRef.current;
      if (head) {
        head.style.opacity = String(1 - h);
        head.style.transform = `translate3d(0, ${(-h * vh * 0.1).toFixed(1)}px, 0)`;
        head.style.filter = h > 0 ? `blur(${(h * 10).toFixed(1)}px)` : "";
        head.style.visibility = h >= 1 ? "hidden" : "";
      }

      const glow = glowRef.current;
      if (glow) {
        glow.style.opacity = String(0.14 + formed * 0.86);
        glow.style.transform = `translate3d(0, ${((1 - formed) * vh * 0.16).toFixed(1)}px, 0)`;
      }
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [mode, works]);

  /** Scroll so that the given work is fully dealt and on screen. */
  const revealWork = React.useCallback(
    (index: number, behavior: ScrollBehavior) => {
      if (mode === "pinned") {
        const track = trackRef.current;
        if (!track) return;
        const rect = track.getBoundingClientRect();
        const distance = Math.max(1, rect.height - window.innerHeight);
        const target = window.scrollY + rect.top + distance * Math.min(1, LANDED_PROGRESS + 0.02);
        window.scrollTo({ top: target, behavior });
        return;
      }
      slotRefs.current[index]?.scrollIntoView({ block: "center", behavior });
    },
    [mode]
  );

  // Links like /portfolio#portfolio-project-p3 (used on the home page).
  React.useEffect(() => {
    let frame = 0;
    const syncFromHash = () => {
      const targetId = decodeURIComponent(window.location.hash.slice(1));
      const index = works.findIndex((work) => `portfolio-project-${work.id}` === targetId);
      if (index < 0) return;
      const reduced = window.matchMedia(REDUCED_QUERY).matches;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => revealWork(index, reduced ? "auto" : "smooth"));
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", syncFromHash);
    };
  }, [works, revealWork]);

  const headingBlock = (
    <div
      ref={headingRef}
      className={cn(styles.intro, mode === "pinned" && styles.introPinned)}
    >
      <Heading className={styles.heading}>{heading}</Heading>
      {description ? <p className={styles.description}>{description}</p> : null}
      {mode === "pinned" ? (
        <span className={styles.cue} aria-hidden>
          <ChevronDown className="h-5 w-5" />
        </span>
      ) : null}
    </div>
  );

  const grid = (
    <ul className={styles.grid} aria-label={heading}>
      {works.map((work, index) => (
        <li
          key={work.id}
          id={`portfolio-project-${work.id}`}
          className={styles.slot}
          ref={(node) => {
            slotRefs.current[index] = node;
          }}
        >
          <Link
            href={work.href}
            ref={(node) => {
              cardRefs.current[index] = node;
            }}
            className={styles.card}
            data-landed={mode === "static" ? "true" : "false"}
            data-side={index % 2 === 0 ? "left" : "right"}
            aria-label={`${work.title} ${work.linkLabel}`}
            onFocus={(event) => {
              // Keyboard only: a mouse press also focuses the link, and scrolling
              // then would pull the card from under the pointer and lose the click.
              if (!event.currentTarget.matches(":focus-visible")) return;
              if (mode === "pinned" && progressRef.current < LANDED_PROGRESS) {
                revealWork(index, "auto");
              }
            }}
          >
            <span className={styles.face}>
              <img
                src={work.imgSrc}
                alt=""
                loading="eager"
                decoding="async"
                className={styles.image}
              />
              <span className={styles.shade} aria-hidden />
              <span className={styles.sheen} aria-hidden />
              <span className={styles.content}>
                <span className={styles.icon} aria-hidden>
                  {work.icon}
                </span>
                <span className={styles.title}>{work.title}</span>
                <span className={styles.link} aria-hidden>
                  <span>{work.linkLabel}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  if (mode === "pinned") {
    return (
      <section
        id={id}
        className={cn(styles.root, styles.pinned, bleedTop && styles.bleedTop, className)}
        data-mode="pinned"
      >
        <div ref={trackRef} className={styles.track}>
          <div className={styles.stage}>
            <div ref={glowRef} className={styles.glow} aria-hidden />
            {headingBlock}
            {grid}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id={id}
      className={cn(styles.root, mode === "column" ? styles.column : styles.static, className)}
      data-mode={mode}
      data-card-deal={mode}
    >
      {headingBlock}
      <div className={styles.listWrap}>
        <div ref={glowRef} className={styles.glow} aria-hidden />
        {grid}
      </div>
    </section>
  );
}
