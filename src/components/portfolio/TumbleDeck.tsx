"use client";

/**
 * TumbleDeck — the interface cases as a deck of standing covers. As the page
 * scrolls, the front cover tips forward over its bottom edge, lands on the
 * floor, and the next one steps up. The idea follows @kedhareswer's "Flipping
 * Website Screenshot Deck" (21st.dev, MIT); this is our own rebuild for the
 * nocturnal site: real covers, captions in four languages, links.
 *
 * - The section pins for one short scroll per cover (`--step` in the CSS) and then lets
 *   the page go on.
 * - The covers follow the hand: a finger that travels a third of a step tips the cover by
 *   a third, back and forth, over as many covers as it goes. The wheel does the same,
 *   smoothed a little so that single clicks blend into one movement.
 * - Let go, and the deck comes to rest on a whole cover: the next one if the cover was
 *   tipped far enough or flicked, else the one before.
 * - The wheel stops at the near end of the deck on the way in, and at both ends on the way
 *   out; the next turn scrolls the page. A fling on a touch screen is caught at the near
 *   end by native scroll snapping. Scrollbar and keyboard move the covers as they scroll.
 * - Arrow buttons, project names, left/right keys, the dots on the right and a click on
 *   any cover turn the deck to that cover.
 * - No cover appears twice. A title card lies on the floor under the first cover,
 *   and an end card stands behind the last one: one more flip brings it to the front.
 * - Reduced motion: covers change at once at the halfway point, without the fall.
 *
 * Every size in the scene is a share of the cover height `--h` (see the CSS).
 */

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { getScrollGoal, jumpPageTo, scrollPageTo } from "@/lib/pageScroll";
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
/** Distance between two standing covers, as a share of the cover height. */
const GAP = 0.24;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Tips like a real card: moves at the first touch, gathers speed, then a soft landing. */
const fall = (t: number) => (t < 0.3 ? 0.5 * (t / 0.3) ** 1.8 : 1 - 0.5 * ((1 - t) / 0.7) ** 4.2);
/** After the finger lets go: carries its speed on and slows down into place. */
const land = (t: number) => 1 - (1 - t) ** 3;
const LAND_MS = 400;

/**
 * How each way of moving behaves. `need`: how far a cover has to be tipped to go on by itself
 * once the hand stops. `pause`: how long it has to stop for, in ms. `lag`: time in ms the
 * covers take to catch up; a finger on the glass has none.
 */
const FINGER = { need: 0.3, pause: 160, lag: 0 };
const TRACKPAD = { need: 0.2, pause: 240, lag: 32 };
/** One click of a wheel is about a quarter of a cover, and has to be enough. */
const WHEEL = { need: 0.08, pause: 160, lag: 70 };

/** Finger speed in px per ms from which letting go is a flick. */
const FLICK = 0.2;
/** Finger travel in px before a movement in the deck counts as up/down or sideways. */
const SLOP = 6;
/** How far the first and the last card give when pulled past the end. */
const GIVE = 0.12;
/** The wheel brings the deck into place once an ordinary scroll would end this close to it (share of the screen). */
const CATCH = 0.2;
/**
 * Closer than this to the deck, a swipe towards it moves the page by script, so that it can go
 * on into the covers (share of the screen; wider than the browser's own snapping range, which
 * would pull the page in with a jump).
 */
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
  const deckRef = React.useRef<HTMLDivElement>(null);
  /** The last touch turned the deck, so it is not a tap on a cover. */
  const swipedRef = React.useRef(false);
  /** Set by the deck effect (see `moveTo`). */
  const moveRef = React.useRef<(index: number) => void>(() => {});
  const [active, setActive] = React.useState(0);

  // Moves the covers. Writes styles straight to the DOM, no React re-render per frame.
  React.useLayoutEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    // One cover lies on the floor, one stands in front, the rest wait behind it.
    const behind = Math.min(4, count - 2);
    const touchFirst = isTouchFirst();
    let frame = 0;
    let lastTime = 0;
    let restTimer = 0;

    // Where the page stands in the deck, in covers: 2.25 is a quarter of the way from the third
    // to the fourth. The covers are drawn at `place + shift`. The shift is what a finger adds,
    // or what is left of a movement; it dies out by itself.
    let place = 0;
    // Starts one flip early: the title card tips over as the deck comes into view.
    let shift = reduced ? 0 : -1;
    let entered = reduced;
    let glide: { from: number; start: number; ms: number; ease: (t: number) => number } | null = null;
    // The place the page was sent to, until it gets there.
    let held: number | null = null;
    let heldGap = Infinity;
    // The last movement by hand: its direction and what made it.
    let heading: 1 | -1 = 1;
    let hand = touchFirst ? FINGER : WHEEL;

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
      dotRefs.current.forEach((dot, index) => {
        const near = clamp(1 - Math.abs(index - Math.max(0, position)), 0, 1);
        const passed = clamp(position - index, 0, 1);
        dot?.style.setProperty("--near", near.toFixed(3));
        dot?.style.setProperty("--lit", Math.max(near, passed * 0.55).toFixed(3));
      });
    };

    const tick = (now: number) => {
      frame = 0;
      const delta = Math.min(48, now - lastTime || 16);
      lastTime = now;
      if (glide) {
        const t = clamp((now - glide.start) / glide.ms, 0, 1);
        shift = t < 1 ? glide.from * (1 - glide.ease(t)) : 0;
        if (t >= 1) glide = null;
      } else if (entered && touch?.use !== "turn") {
        shift = hand.lag ? shift * Math.exp(-delta / hand.lag) : 0;
        if (Math.abs(shift) < 0.0005) shift = 0;
      }
      draw(reduced ? Math.round(place + shift) : place + shift);
      if (glide || (shift && entered && touch?.use !== "turn")) {
        frame = window.requestAnimationFrame(tick);
      } else lastTime = 0;
    };

    const wake = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };

    /** Lets the covers run from `from` (measured from `place`) into place. */
    const play = (from: number, ms: number, ease: (t: number) => number) => {
      shift = reduced ? 0 : from;
      glide = shift ? { from, start: performance.now(), ms, ease } : null;
      wake();
    };

    const layout = () => {
      const { top, height } = track.getBoundingClientRect();
      const step = Math.max(1, height - stage.offsetHeight) / count;
      const start = window.scrollY + top;
      return {
        top,
        step,
        start,
        end: start + step * count,
        /** The stage fills the screen: the page can move under it without anybody seeing it. */
        pinned: top <= 2 && top >= -step * count - 2,
      };
    };

    /** Takes note of a new place. With `keep`, the covers stay where they are for now. */
    const setPlace = (next: number, keep: boolean) => {
      if (keep) {
        glide = null;
        shift = reduced ? 0 : place + shift - next;
      }
      place = next;
      setActive(Math.round(next));
    };

    const restSoon = () => {
      window.clearTimeout(restTimer);
      restTimer = window.setTimeout(rest, hand.pause);
    };

    /** Turns the deck to a stop at once, while the page goes there. */
    const moveTo = (
      index: number,
      { ms, ease = fall, quick = false }: { ms?: number; ease?: typeof fall; quick?: boolean } = {},
    ) => {
      const { start, step, pinned } = layout();
      const from = place + shift - index;
      const way = Math.abs(from);
      entered = true;
      held = index;
      heldGap = Infinity;
      setPlace(index, false);
      if (pinned) jumpPageTo(start + step * index);
      else scrollPageTo(start + step * index, { quick });
      play(
        from,
        ms ?? (way < 1 ? Math.max(180, FLIP_MS * Math.sqrt(way)) : Math.min(900, FLIP_MS + (way - 1) * 140)),
        ease,
      );
      restSoon();
    };
    moveRef.current = moveTo;

    /** The whole cover that a deck left at `position` goes to. */
    const stopFrom = (position: number, direction: 1 | -1, need: number) => {
      const last = direction > 0 ? Math.floor(position + 0.001) : Math.ceil(position - 0.001);
      return clamp(Math.abs(position - last) >= need ? last + direction : last, 0, count);
    };

    /** The hand has stopped: finish the flip, or take it back. */
    const rest = () => {
      if (touch) return;
      const { top, step } = layout();
      if (held !== null) {
        // The page stopped before it got there: carry on from where it is.
        held = null;
        const at = clamp(-top / step, 0, count);
        if (Math.abs(at - place) * step > 1) {
          setPlace(at, true);
          play(shift, LAND_MS, land);
        }
      }
      if (Math.abs(place - Math.round(place)) * step > 1) {
        moveTo(stopFrom(place, heading, hand.need));
      }
    };

    /** The page has moved. */
    const read = () => {
      const { top, step } = layout();
      const middle = window.innerHeight * 0.5;
      if (!entered && top < middle && top + track.offsetHeight > middle) {
        entered = true;
        play(shift, FLIP_MS, fall);
      }
      const at = -top / step;
      if (held !== null) {
        const gap = Math.abs(at - held);
        if (gap * step <= 1) held = null;
        else if (gap > heldGap + 0.05) {
          // The visitor scrolled the other way in the meantime.
          held = null;
          setPlace(clamp(at, 0, count), true);
          play(shift, LAND_MS, land);
        } else heldGap = Math.min(heldGap, gap);
        restSoon();
        return;
      }
      const next = clamp(at, 0, count);
      // Less than a pixel is the browser rounding a place we chose ourselves.
      if (Math.abs(next - place) * step <= 1) return;
      heading = next > place ? 1 : -1;
      // On a computer this is the keyboard or the scrollbar: a single key press must be enough.
      if (!touchFirst) hand = WHEEL;
      setPlace(next, false);
      wake();
      restSoon();
    };

    let size = { width: window.innerWidth, step: layout().step };
    const onResize = () => {
      const { start, step } = layout();
      const changed = size.width !== window.innerWidth || Math.abs(size.step - step) > 0.5;
      size = { width: window.innerWidth, step };
      // Stay on the same cover. The browser bar sliding away on a phone changes neither.
      if (changed && place > 0 && place < count) jumpPageTo(start + step * place);
      read();
    };

    const readWheel = createWheelSteps();
    // What the running wheel movement is for: scrolling the page, turning the covers, or
    // nothing any more, because it has just brought the deck into place.
    let wheelFor: "page" | "deck" | "done" = "page";

    const onWheel = (event: WheelEvent) => {
      const { direction, delta, step: fresh, clicks } = readWheel(event);
      if (!direction || !event.cancelable) return;
      // Menus and dialogs scroll on their own.
      if (document.body.style.overflow === "hidden") return;
      if ((event.target as Element | null)?.closest?.('[aria-modal="true"], [data-lenis-prevent]')) return;

      const { start, end, step, pinned } = layout();
      if (pinned || held !== null) {
        const leaving = direction > 0 ? place > count - 0.001 : place < 0.001;
        if (fresh) wheelFor = leaving ? "page" : "deck";
      } else if (fresh || wheelFor === "page") {
        // On the way in: stop at the near end of the deck instead of rushing past it.
        const goal = getScrollGoal() + delta;
        const reach = window.innerHeight * CATCH;
        const caught =
          direction > 0
            ? window.scrollY < start && goal > start - reach
            : window.scrollY > end && goal < end + reach;
        wheelFor = caught ? "done" : "page";
        if (caught) moveTo(direction > 0 ? 0 : count, { quick: true });
      }

      if (wheelFor === "page") return;
      event.preventDefault();
      (event as WheelEvent & { lenisStopPropagation?: boolean }).lenisStopPropagation = true;
      if (wheelFor === "done" || !pinned) return;

      heading = direction;
      hand = clicks ? WHEEL : TRACKPAD;
      entered = true;
      setPlace(clamp(place + delta / step, 0, count), true);
      held = place;
      heldGap = Infinity;
      jumpPageTo(start + step * place);
      wake();
      restSoon();
    };

    // The finger on the screen: undecided, turning the covers, or scrolling the page.
    let touch: {
      x: number;
      y: number;
      use: "open" | "turn" | "page";
      onDeck: boolean;
      /** Too far from the deck for this swipe to be about it. */
      far: boolean;
      sideways: boolean;
      /** Began just outside the deck: the page moves with the finger until the deck is in place. */
      outside: boolean;
      /** Where the finger and the covers were when it began to turn them. */
      origin: number;
      from: number;
      step: number;
      trail: { time: number; at: number }[];
    } | null = null;

    // Snapping stops a fling from outside at the near end. It is off while a swipe leaves the
    // deck, or it would pull the page straight back.
    const root = document.documentElement;
    const snap = (on: boolean) => {
      if (touchFirst) root.style.scrollSnapType = on ? "y proximity" : "";
    };

    const onTouchStart = (event: TouchEvent) => {
      if (touch) onTouchEnd(event);
      if (event.touches.length !== 1 || document.body.style.overflow === "hidden") return;
      const target = event.target as Element | null;
      if (target?.closest?.('[aria-modal="true"]')) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const { top, bottom } = track.getBoundingClientRect();
      const reach = window.innerHeight * NEAR;
      const far = top > reach || bottom < stage.offsetHeight - reach;
      if (far) snap(true);
      hand = FINGER;
      touch = {
        x,
        y,
        use: "open",
        onDeck: Boolean(target && deckRef.current?.contains(target)),
        far,
        sideways: false,
        outside: false,
        origin: 0,
        from: 0,
        step: 1,
        trail: [],
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!touch || touch.use === "page") return;
      if (event.touches.length !== 1) {
        onTouchEnd(event);
        return;
      }
      const { clientX: x, clientY: y } = event.touches[0];

      if (touch.use === "open") {
        const dx = x - touch.x;
        const dy = y - touch.y;
        if (!dx && !dy) return;
        const { top, step, pinned } = layout();
        const sideways = touch.onDeck && Math.abs(dx) > Math.abs(dy);
        if (!sideways) {
          if (!dy) return;
          const inside = pinned
            ? dy < 0
              ? place < count - 0.001
              : place > 0.001
            : !touch.far && dy < 0 === top > 0;
          // The first move decides: once the browser has started to scroll, it can't be stopped.
          if (!inside || !event.cancelable) {
            touch.use = "page";
            if (!inside && !touch.far) snap(false);
            return;
          }
        }
        if ((pinned || !sideways) && event.cancelable) event.preventDefault();
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return;
        if (!event.cancelable) return;
        touch.use = "turn";
        touch.sideways = sideways;
        touch.outside = !pinned && !sideways;
        touch.origin = sideways ? x : y;
        touch.from = touch.outside ? -top / step : place + shift;
        touch.step = step;
        if (touch.outside) held = null;
        glide = null;
        entered = true;
        swipedRef.current = true;
      }

      if (event.cancelable) event.preventDefault();
      const goal = touch.from - ((touch.sideways ? x : y) - touch.origin) / touch.step;
      const inside = clamp(goal, 0, count);
      const past = goal - inside;
      touch.trail.push({ time: event.timeStamp, at: goal });
      if (touch.outside) {
        // The way to the deck is page, the rest is covers.
        const { start } = layout();
        jumpPageTo(start + touch.step * (past ? goal : place));
        shift = inside - place;
      } else {
        shift = inside + Math.sign(past) * GIVE * (1 - Math.exp(-3 * Math.abs(past))) - place;
      }
      setActive(Math.round(inside));
      wake();
    };

    const onTouchEnd = (event: TouchEvent) => {
      const ended = touch;
      touch = null;
      if (!ended) return;
      if (ended.use !== "turn") {
        restSoon();
        return;
      }
      const at = place + shift;
      const goal = ended.trail[ended.trail.length - 1].at;
      // Speed over the last tenth of a second, in covers per ms. A finger that waited has none.
      const recent = ended.trail.filter(({ time }) => event.timeStamp - time < 100);
      const time = recent.length > 1 ? event.timeStamp - recent[0].time : 0;
      const speed = time ? (goal - recent[0].at) / Math.max(8, time) : 0;
      const flicked = Math.abs(speed) * ended.step > FLICK;
      const direction = (flicked ? speed : goal - ended.from) < 0 ? -1 : 1;
      if (ended.outside && (goal < 0 || goal > count)) {
        // Still on the way: bring the deck into place, unless the finger turned back.
        if (goal < 0 === direction > 0) moveTo(goal < 0 ? 0 : count);
        else snap(false);
        return;
      }
      const stop = flicked
        ? clamp(direction > 0 ? Math.ceil(at) : Math.floor(at), 0, count)
        : stopFrom(at, direction, hand.need);
      const way = Math.abs(stop - at);
      // `land` starts at three times its average speed; meet the finger's own if that is faster.
      const ms = Math.min(LAND_MS * Math.sqrt(Math.min(1, way)), (3 * way) / Math.max(1e-6, Math.abs(speed)));
      moveTo(stop, { ms: Math.max(200, ms), ease: land });
    };

    snap(true);
    draw(place + shift);
    read();
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", onResize);
    // Capture: decide before the page's smooth scrolling sees the event.
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(restTimer);
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", onResize);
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
          ref={deckRef}
          className={styles.deck}
          aria-hidden
          onPointerDown={() => {
            swipedRef.current = false;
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
              <button
                type="button"
                data-name={work.name}
                aria-current={index === active}
                onClick={() => goTo(index)}
              >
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
