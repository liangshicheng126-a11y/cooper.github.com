"use client";

/**
 * TumbleDeck — the interface cases as a deck of standing covers. As the page
 * scrolls, the front cover tips forward over its bottom edge, lands on the
 * floor, and the next one steps up. The idea follows @kedhareswer's "Flipping
 * Website Screenshot Deck" (21st.dev, MIT); this is our own rebuild for the
 * nocturnal site: real covers, captions in four languages, links.
 *
 * - The section pins for one short scroll per cover and then lets the page go
 *   on. A flip always ends on a whole cover.
 * - While it is pinned, one turn of the wheel (or one trackpad swipe) turns exactly one
 *   cover, at once. Past the first or the last stop the wheel scrolls the page again.
 *   One swipe up or down on a touch screen does the same. A fling from outside is caught
 *   at the near end by native scroll snapping. Scrollbar and keyboard scroll freely.
 * - Arrow buttons, project names, left/right keys, a sideways swipe, the dots on
 *   the right and a click on any cover all move the same scroll position.
 * - No cover appears twice. A title card lies on the floor under the first cover,
 *   and an end card stands behind the last one: one more flip brings it to the front.
 * - Reduced motion: covers change at once, without the fall.
 *
 * Every size in the scene is a share of the cover height `--h` (see the CSS).
 */

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { getScrollGoal, scrollPageTo } from "@/lib/pageScroll";
import { createWheelSteps } from "@/lib/wheelSteps";
import styles from "./TumbleDeck.module.css";

export type DeckWork = {
  id: string;
  /** Short name for the project list. */
  name: string;
  title: string;
  category: string;
  desc: string;
  href: string;
  /** Opens a separate website in a new tab. */
  external?: boolean;
  linkLabel: string;
  cover: React.ReactNode;
};

/** The last stop, after every work has tipped over. */
export type DeckEnd = {
  /** On the card's top edge while it waits behind the last cover, above the caption, and on its dot. */
  name: string;
  /** Large on the card. */
  message: string;
  /** Card button: back to the first cover. */
  restart: string;
  /** Caption beside the deck. */
  title: string;
  desc: string;
  href: string;
  linkLabel: string;
};

type TumbleDeckProps = {
  heading: string;
  works: DeckWork[];
  end: DeckEnd;
  labels: { previous: string; next: string; list: string };
};

const FLIP_MS = 480;
/** How far the front cover leans while the scroll is on its way to the next one. */
const LEAN = 0.08;
const LEAN_IDLE_MS = 140;
/** Distance between two standing covers, as a share of the cover height. */
const GAP = 0.24;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Tips like a real card: moves at the first touch, gathers speed, then a soft landing. */
const fall = (t: number) => (t < 0.3 ? 0.5 * (t / 0.3) ** 1.8 : 1 - 0.5 * ((1 - t) / 0.7) ** 4.2);
/** The wheel brings the deck into place once an ordinary scroll would end this close to it (share of the screen). */
const CATCH = 0.2;
/** Finger travel in px that turns a cover; until then the cover leans along with the finger. */
const SWIPE = 28;
/** Closer than this to the deck, a swipe towards it is a turn too (share of the screen; wider than the browser's own snapping range). */
const NEAR = 0.4;

/** Phones and tablets: no smooth wheel scrolling (see SmoothScroll), so native snapping can be used. */
const isTouchFirst = () => !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export default function TumbleDeck({ heading, works, end, labels }: TumbleDeckProps) {
  const count = works.length;
  // Stops: 0 … count - 1 are the works, `count` is the end card.
  const reduced = usePrefersReducedMotion();
  const trackRef = React.useRef<HTMLElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  // In deck order: the title card, every work, the end card. Stop n is card n + 1.
  const cardRefs = React.useRef<(HTMLElement | null)[]>([]);
  const dotRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const swipeRef = React.useRef<{ x: number; y: number } | null>(null);
  const swipedRef = React.useRef(false);
  /** Set by the deck effect (see `moveTo`). */
  const moveRef = React.useRef<(index: number) => void>(() => {});
  const [active, setActive] = React.useState(0);

  // Scroll-driven flips. Writes styles straight to the DOM, no React re-render per frame.
  React.useLayoutEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    // One cover lies on the floor, one stands in front, the rest wait behind it.
    const behind = Math.min(4, count - 2);
    let frame = 0;
    let idleTimer = 0;
    let lastTime = 0;
    // Starts one flip early: the title card tips over as the deck comes into view.
    let entered = reduced;
    let target = 0;
    let rest = reduced ? 0 : -1;
    let flip: { from: number; start: number; ms: number } | null = null;
    let lean = 0;
    let leanTo = 0;
    // The stop asked for by a button or the wheel, until the scroll gets there.
    let asked: number | null = null;
    let askedGap = Infinity;

    const draw = (position: number) => {
      const first = Math.floor(position) - 1;
      const visible = new Set<number>();
      for (let k = first; k <= first + behind + 2; k += 1) {
        const offset = k - position;
        if (offset <= -2 || offset > behind + 1) continue;
        const slot = k + 1;
        const card = cardRefs.current[slot];
        if (!card) continue;
        visible.add(slot);
        const fallen = clamp(-offset, 0, 1);
        card.style.visibility = "visible";
        // A cover that fell later rests on top of the one before it.
        card.style.transform =
          offset < 0
            ? `translateY(${offset > -1 ? -2 : -1}px) rotateX(${(-90 * fallen).toFixed(2)}deg)`
            : `translate3d(0, 0, calc(var(--h) * ${(-offset * GAP).toFixed(4)}))`;
        card.style.opacity = offset > behind ? (behind + 1 - offset).toFixed(3) : "1";
        card.style.setProperty(
          "--shade",
          (offset < 0 ? 0.42 * fallen : Math.min(0.24, offset * 0.06)).toFixed(3),
        );
        card.style.setProperty("--waiting", clamp(offset * 2, 0, 1).toFixed(3));
      }
      cardRefs.current.forEach((card, slot) => {
        if (card && !visible.has(slot)) card.style.visibility = "hidden";
      });
    };

    const tick = (now: number) => {
      frame = 0;
      const delta = Math.min(48, now - lastTime || 16);
      lastTime = now;
      if (flip) {
        const t = clamp((now - flip.start) / flip.ms, 0, 1);
        rest = flip.from + (target - flip.from) * fall(t);
        if (t >= 1) {
          rest = target;
          flip = null;
        }
      }
      lean += (leanTo - lean) * (1 - Math.exp(-delta / 70));
      if (Math.abs(leanTo - lean) < 0.0005) lean = leanTo;
      draw(rest + (entered ? lean : 0));
      if (flip || lean !== leanTo) frame = window.requestAnimationFrame(tick);
      else lastTime = 0;
    };

    const wake = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };

    const flipTo = (next: number) => {
      target = next;
      setActive(next);
      if (!entered) return;
      // Fall on from the leaning pose instead of straightening up first.
      rest += lean;
      lean = 0;
      leanTo = 0;
      if (reduced) {
        rest = next;
        flip = null;
      } else {
        const steps = Math.abs(next - rest);
        flip = { from: rest, start: performance.now(), ms: Math.min(900, FLIP_MS + (steps - 1) * 140) };
      }
      wake();
    };

    const read = () => {
      const rect = track.getBoundingClientRect();
      const viewport = window.innerHeight;
      if (!entered && rect.top < viewport * 0.5 && rect.bottom > viewport * 0.5) {
        entered = true;
        flipTo(target);
      }
      const distance = Math.max(1, rect.height - stage.offsetHeight);
      const progress = clamp(-rect.top / distance, 0, 1) * count;
      // The dots follow the scroll itself, so they already move while a flip is on its way.
      dotRefs.current.forEach((dot, index) => {
        const near = clamp(1 - Math.abs(index - progress), 0, 1);
        const passed = clamp(progress - index, 0, 1);
        dot?.style.setProperty("--near", near.toFixed(3));
        dot?.style.setProperty("--lit", Math.max(near, passed * 0.55).toFixed(3));
      });
      if (asked !== null) {
        const gap = Math.abs(progress - asked);
        // Arrived, or the visitor scrolled the other way in the meantime.
        if (gap < 0.02 || gap > askedGap + 0.05) asked = null;
        else askedGap = Math.min(askedGap, gap);
      }
      const nearest = asked ?? Math.round(progress);
      if (nearest !== target) flipTo(nearest);
      if (!reduced && asked === null) {
        leanTo = flip ? 0 : clamp((progress - nearest) * LEAN * 2, -LEAN, LEAN);
      }
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        leanTo = 0;
        wake();
        if (asked !== null) {
          asked = null;
          read();
        }
      }, LEAN_IDLE_MS);
      wake();
    };

    /** Turns the deck to a stop at once, while the page scrolls there. */
    const moveTo = (index: number, quick = false) => {
      asked = index;
      askedGap = Infinity;
      read();
      const { top, bottom, height } = track.getBoundingClientRect();
      const distance = height - stage.offsetHeight;
      // On touch screens the page moves in one go while the stage is pinned: nobody sees it,
      // and the next swipe can't interrupt it halfway.
      const pinned = top <= 2 && bottom >= stage.offsetHeight - 2;
      scrollPageTo(window.scrollY + top + (distance * index) / count, {
        quick,
        instant: pinned && isTouchFirst(),
      });
    };
    moveRef.current = moveTo;

    const readWheel = createWheelSteps();
    // What the running wheel movement is for: turning the deck, or scrolling the page.
    let wheelTurns = false;

    const onWheel = (event: WheelEvent) => {
      const { direction, delta, step } = readWheel(event);
      if (!direction || !event.cancelable) return;
      // Menus and dialogs scroll on their own.
      if (document.body.style.overflow === "hidden") return;
      if ((event.target as Element | null)?.closest?.('[aria-modal="true"], [data-lenis-prevent]')) return;

      const rect = track.getBoundingClientRect();
      const start = window.scrollY + rect.top;
      const end = start + rect.height - stage.offsetHeight;
      // On its way to a stop counts as there, so a quick second turn is not lost.
      const pinned = asked !== null || (window.scrollY > start - 2 && window.scrollY < end + 2);
      let next: number | null = null;

      if (pinned) {
        if (step) {
          const wanted = target + direction;
          wheelTurns = wanted >= 0 && wanted <= count;
          if (wheelTurns) next = wanted;
        }
      } else if (step || !wheelTurns) {
        // On the way in: stop at the near end of the deck instead of rushing past it.
        const goal = getScrollGoal() + delta;
        const reach = window.innerHeight * CATCH;
        wheelTurns =
          direction > 0
            ? window.scrollY < start && goal > start - reach
            : window.scrollY > end && goal < end + reach;
        if (wheelTurns) next = direction > 0 ? 0 : count;
      }

      if (!wheelTurns) return;
      event.preventDefault();
      (event as WheelEvent & { lenisStopPropagation?: boolean }).lenisStopPropagation = true;
      if (next === null) return;
      moveTo(next, true);
    };

    // The finger on the screen: undecided, turning the deck, done with its one cover, or scrolling the page.
    let touch: { x: number; y: number; use: "open" | "turn" | "done" | "page" } | null = null;

    // Snapping stops a fling from outside at the near end. It is off while a swipe leaves the
    // deck, or it would pull the page straight back.
    const root = document.documentElement;
    const touchFirst = isTouchFirst();
    const snap = (on: boolean) => {
      if (touchFirst) root.style.scrollSnapType = on ? "y proximity" : "";
    };

    /** The stop a finger moving this way asks for, or null when it leaves the deck. */
    const stopFor = (direction: 1 | -1) => {
      const { top, bottom } = track.getBoundingClientRect();
      if (top > 2) return direction > 0 ? 0 : null;
      if (bottom < stage.offsetHeight - 2) return direction < 0 ? count : null;
      const wanted = target + direction;
      return wanted >= 0 && wanted <= count ? wanted : null;
    };

    const onTouchStart = (event: TouchEvent) => {
      touch = null;
      if (event.touches.length !== 1 || document.body.style.overflow === "hidden") return;
      if ((event.target as Element | null)?.closest?.('[aria-modal="true"]')) return;
      const { top, bottom } = track.getBoundingClientRect();
      const reach = window.innerHeight * NEAR;
      if (top > reach || bottom < stage.offsetHeight - reach) {
        snap(true);
        return;
      }
      touch = { x: event.touches[0].clientX, y: event.touches[0].clientY, use: "open" };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!touch || touch.use === "page") return;
      if (event.touches.length !== 1) {
        onTouchEnd();
        return;
      }
      const dx = event.touches[0].clientX - touch.x;
      const dy = event.touches[0].clientY - touch.y;
      if (touch.use === "open") {
        if (!dy || Math.abs(dx) > Math.abs(dy)) return;
        // The first move decides: once the browser has started to scroll, it can't be stopped.
        const inside = stopFor(dy < 0 ? 1 : -1) !== null;
        touch.use = inside && event.cancelable ? "turn" : "page";
        if (touch.use === "page") {
          snap(inside);
          return;
        }
      }
      if (event.cancelable) event.preventDefault();
      if (touch.use === "done") return;
      const wanted = stopFor(dy < 0 ? 1 : -1);
      if (wanted !== null && Math.abs(dy) >= SWIPE && Math.abs(dy) > Math.abs(dx)) {
        touch.use = "done";
        swipedRef.current = true;
        moveTo(wanted);
      } else if (!reduced && !flip && entered) {
        leanTo = wanted !== null && wanted !== target ? clamp(-dy / SWIPE, -1, 1) * LEAN : 0;
        wake();
      }
    };

    const onTouchEnd = () => {
      if (touch?.use === "turn") {
        leanTo = 0;
        wake();
      }
      touch = null;
    };

    snap(true);
    draw(rest);
    read();
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    // Capture: decide before the page's smooth scrolling sees the event.
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idleTimer);
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      snap(false);
    };
  }, [count, reduced]);

  const goTo = (index: number) => {
    if (index >= 0 && index <= count) moveRef.current(index);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") goTo(active + 1);
    else if (event.key === "ArrowLeft") goTo(active - 1);
    else return;
    event.preventDefault();
  };

  const handleCoverClick = (event: React.MouseEvent, index: number) => {
    if (swipedRef.current) event.preventDefault();
    else if (index !== active) {
      event.preventDefault();
      goTo(index);
    }
  };

  // Beside the heading on narrow screens, between the arrows on wide ones (see the CSS).
  const position = (
    <span className={styles.count} aria-hidden>
      {Math.min(active + 1, count)} / {count}
    </span>
  );

  return (
    <section
      ref={trackRef}
      className={styles.track}
      style={{ "--flips": count, "--stops": count + 1 } as React.CSSProperties}
      data-tumble-deck
    >
      {/* Where a fling on a touch screen comes to rest: one point per stop. */}
      {Array.from({ length: count + 1 }, (_, stop) => (
        <span
          key={stop}
          className={styles.snap}
          style={{ "--stop": stop } as React.CSSProperties}
          aria-hidden
        />
      ))}
      <div ref={stageRef} className={styles.stage} onKeyDown={handleKeyDown}>
        <div className={styles.head}>
          <h2 className={styles.heading}>{heading}</h2>
          {position}
        </div>

        {/* The covers repeat what the captions say, so assistive tech skips them. */}
        <div
          className={styles.deck}
          aria-hidden
          onPointerDown={(event) => {
            swipedRef.current = false;
            swipeRef.current =
              event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            const start = swipeRef.current;
            swipeRef.current = null;
            if (!start) return;
            const dx = event.clientX - start.x;
            if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(event.clientY - start.y) * 1.2) return;
            swipedRef.current = true;
            goTo(active + (dx < 0 ? 1 : -1));
          }}
          onPointerCancel={() => {
            swipeRef.current = null;
          }}
        >
          <div className={styles.scene}>
            <div
              ref={(node) => {
                cardRefs.current[0] = node;
              }}
              className={`${styles.card} ${styles.titleCard}`}
            >
              <span>COOPER.</span>
              <span>{heading}</span>
            </div>
            {works.map((work, index) => {
              const shared = {
                ref: (node: HTMLAnchorElement | null) => {
                  cardRefs.current[index + 1] = node;
                },
                className: styles.card,
                href: work.href,
                tabIndex: -1,
                draggable: false,
                onClick: (event: React.MouseEvent) => handleCoverClick(event, index),
              };
              return work.external ? (
                <a key={work.id} {...shared} target="_blank" rel="noopener noreferrer">
                  {work.cover}
                </a>
              ) : (
                <Link key={work.id} {...shared}>
                  {work.cover}
                </Link>
              );
            })}
            {/* Waiting behind, it steps to the front like any cover; in front, it leads back to the first. */}
            <button
              ref={(node) => {
                cardRefs.current[count + 1] = node;
              }}
              type="button"
              tabIndex={-1}
              className={`${styles.card} ${styles.endCard}`}
              onClick={() => {
                if (!swipedRef.current) goTo(active === count ? 0 : count);
              }}
            >
              <span className={styles.strip}>
                <span>{end.name}</span>
              </span>
              <span className={styles.endMessage}>{end.message}</span>
              <span className={styles.restart}>
                <ArrowUp />
                {end.restart}
              </span>
            </button>
          </div>

          {/* How far the deck has turned. A pointer shortcut: the arrows and names below do the same job. */}
          <div className={styles.dots}>
            {[...works, end].map((stop, index) => (
              <button
                key={index}
                ref={(node) => {
                  dotRefs.current[index] = node;
                }}
                type="button"
                tabIndex={-1}
                className={index === count ? styles.endDot : styles.dot}
                onClick={() => goTo(index)}
              >
                <span className={styles.dotName}>{stop.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.info}>
          <div className={styles.captions}>
            {works.map((work, index) => {
              const Icon = work.external ? ArrowUpRight : ArrowRight;
              const link = { className: styles.link, href: work.href };
              const label = (
                <>
                  {work.linkLabel}
                  <Icon aria-hidden />
                </>
              );
              return (
                <article
                  key={work.id}
                  className={styles.caption}
                  data-active={index === active}
                  inert={index !== active}
                >
                  <span className={styles.category}>{work.category}</span>
                  <h3 className={styles.title}>{work.title}</h3>
                  <p className={styles.desc}>{work.desc}</p>
                  {work.external ? (
                    <a {...link} target="_blank" rel="noopener noreferrer">
                      {label}
                    </a>
                  ) : (
                    <Link {...link}>{label}</Link>
                  )}
                </article>
              );
            })}
            <article
              className={styles.caption}
              data-active={active === count}
              inert={active !== count}
            >
              <span className={styles.category}>{end.name}</span>
              <h3 className={styles.title}>{end.title}</h3>
              <p className={styles.desc}>{end.desc}</p>
              <Link className={styles.link} href={end.href}>
                {end.linkLabel}
                <ArrowRight aria-hidden />
              </Link>
            </article>
          </div>

          <div className={styles.controls}>
            <button
              type="button"
              aria-label={labels.previous}
              disabled={active === 0}
              onClick={() => goTo(active - 1)}
            >
              <ChevronLeft aria-hidden />
            </button>
            {position}
            <button
              type="button"
              aria-label={labels.next}
              disabled={active === count}
              onClick={() => goTo(active + 1)}
            >
              <ChevronRight aria-hidden />
            </button>
          </div>
        </div>

        <ul className={styles.names} aria-label={labels.list}>
          {works.map((work, index) => (
            <li key={work.id}>
              <button type="button" aria-current={index === active} onClick={() => goTo(index)}>
                {work.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** A website's own home page as the cover (1440 × 756). */
export function ScreenCover({ src }: { src: string }) {
  return <img className={styles.screen} src={src} alt="" decoding="async" draggable={false} />;
}

type PhoneCoverProps = {
  logo: string;
  /** Share of the cover width the logo takes, so logos of different shapes carry equal weight. */
  logoWidth: number;
  /** One-line logo for the top strip: the only part left in view while the cover waits behind others. */
  stripLogo: string;
  kind: string;
  text: string;
  /** Two phones on a transparent ground (right 860 px of the 1440 × 756 cover). */
  phones: string;
  color: string;
  glow: string;
};

/** A phone-only project staged like an app's landing page, in the same format as the website covers. */
export function PhoneCover({
  logo,
  logoWidth,
  stripLogo,
  kind,
  text,
  phones,
  color,
  glow,
}: PhoneCoverProps) {
  return (
    <span
      className={styles.phoneCover}
      style={
        { "--cover": color, "--cover-glow": glow, "--logo": logoWidth } as React.CSSProperties
      }
    >
      <span className={styles.disc} />
      <span className={styles.strip}>
        <img src={stripLogo} alt="" draggable={false} />
        <span>{kind}</span>
      </span>
      <span className={styles.copy}>
        <img src={logo} alt="" draggable={false} />
        <span>
          {text.split("\n").map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </span>
      <img className={styles.phones} src={phones} alt="" decoding="async" draggable={false} />
    </span>
  );
}
