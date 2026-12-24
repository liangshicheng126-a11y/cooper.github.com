"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";

import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils";
import styles from "./Stack.module.css";

type AnimationConfig = {
  stiffness: number;
  damping: number;
};

type StackProps = {
  randomRotation?: boolean;
  sensitivity?: number;
  cards?: ReactNode[];
  animationConfig?: AnimationConfig;
  sendToBackOnClick?: boolean;
  autoplay?: boolean;
  autoplayDelay?: number;
  pauseOnHover?: boolean;
  className?: string;
  ariaLabel?: string;
};

type FlightDirection = 1 | -1;

// Left: the pile fans out to the right, so this side is clear and stays on screen.
const DEFAULT_DIRECTION: FlightDirection = -1;

/** "out": sliding clear of the pile, still on top. "back": tucking in underneath. */
type Flight = { direction: FlightDirection; phase: "out" | "back"; dragged: boolean };

type CardRotateProps = {
  children: ReactNode;
  /** False when the photo stays, because enough others are already in the air. */
  onSendToBack: (direction: FlightDirection, dragged: boolean) => boolean;
  onFlightCleared: () => void;
  onFlightLanded: () => void;
  flight?: Flight;
  /** Playback speed of the flight; raised while the visitor browses quickly. */
  pace: number;
  sensitivity: number;
  disableDrag: boolean;
  enableClick: boolean;
  isTop: boolean;
  zIndex: number;
  animationConfig: AnimationConfig;
};

// Sending a photo to the back is one loop: out past the edge of the pile, then
// in underneath it. The layer only changes at the far point, where the photo is
// clear of the others and momentarily still, so the swap itself is never seen.
const FLIGHT_OUT_SECONDS = 0.44;
const FLIGHT_BACK_SECONDS = 0.6;
/** Moving between slots in the pile takes about as long as the flight. */
const SLOT_MS = 900;
const FLIGHT_TURN_DEG = 34;
// Quick browsing speeds the photos up instead of dropping taps.
const PACE_CALM = 1;
const PACE_OVERLAPPING = 1.6;
const PACE_HURRIED = 2.6;
/** Taps kept for later when too many photos are in the air. */
const MAX_PENDING_TAPS = 3;
/** How closely a held photo follows the pointer. */
const DRAG_FOLLOW = 0.58;
/** Movement that turns a press into a drag, in px. */
const DRAG_SLOP = { mouse: 3, touch: 8 };
/** Of the photo's own width; the turn and the smaller back slot cover the rest. */
const FLIGHT_REACH = 0.92;
const EASE_IN_OUT_SINE = [0.37, 0, 0.63, 1] as const;
const EASE_OUT_CUBIC = [0.33, 1, 0.68, 1] as const;

function CardRotate({
  children,
  onSendToBack,
  onFlightCleared,
  onFlightLanded,
  flight,
  pace,
  sensitivity,
  disableDrag,
  enableClick,
  isTop,
  zIndex,
  animationConfig,
}: CardRotateProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  // Sideways distance at which the turned photo no longer overlaps the pile.
  const reach = useRef(280);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [12, -12]);
  const rotateY = useTransform(x, (value) => {
    const progress = Math.max(-1, Math.min(1, value / reach.current));
    return FLIGHT_TURN_DEG * Math.sin((progress * Math.PI) / 2);
  });
  const didDrag = useRef(false);
  const press = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    dragging: boolean;
  } | null>(null);
  const flightCallbacks = useRef({ onFlightCleared, onFlightLanded });
  const flightMoves = useRef<ReturnType<typeof animate>[]>([]);
  const paceRef = useRef(pace);
  const phase = flight?.phase;
  const direction = flight?.direction ?? DEFAULT_DIRECTION;
  const dragged = flight?.dragged ?? false;
  const interactive = isTop && !phase;

  useEffect(() => {
    flightCallbacks.current = { onFlightCleared, onFlightLanded };
  }, [onFlightCleared, onFlightLanded]);

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    const measure = () => {
      if (element.offsetWidth) reach.current = element.offsetWidth * FLIGHT_REACH;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [disableDrag]);

  useEffect(() => {
    paceRef.current = pace;
    for (const move of flightMoves.current) move.speed = pace;
  }, [pace]);

  useEffect(() => {
    if (!phase) return;
    press.current = null;
    x.stop();
    y.stop();
    const out = phase === "out";
    const transition = {
      duration: out ? FLIGHT_OUT_SECONDS : FLIGHT_BACK_SECONDS,
      // A flicked photo is already moving, so it only has to slow down.
      ease: out && dragged ? EASE_OUT_CUBIC : EASE_IN_OUT_SINE,
    };
    const moveX = animate(x, out ? direction * reach.current : 0, transition);
    const moveY = animate(y, out ? y.get() * 0.4 - reach.current * 0.05 : 0, transition);
    moveX.speed = paceRef.current;
    moveY.speed = paceRef.current;
    flightMoves.current = [moveX, moveY];
    let active = true;
    void Promise.all([moveX, moveY]).then(() => {
      if (!active) return;
      if (out) flightCallbacks.current.onFlightCleared();
      else flightCallbacks.current.onFlightLanded();
    });
    return () => {
      active = false;
      flightMoves.current = [];
      moveX.stop();
      moveY.stop();
    };
  }, [phase, direction, dragged, x, y]);

  useEffect(() => {
    // Reduced motion drops any offset instead of animating it away.
    if (!disableDrag) return;
    x.stop();
    y.stop();
    x.set(0);
    y.set(0);
  }, [disableDrag, x, y]);

  // The gesture is handled here rather than by Framer's `drag`, which stops the
  // spring when a returning photo is touched again and can leave it stranded.
  // Every way a press can end goes through settle() or onSendToBack().
  const settle = () => {
    for (const value of [x, y]) {
      value.stop();
      // Springs may rest a fraction of a pixel away; always finish exactly home.
      if (Math.abs(value.get()) < 0.5) value.set(0);
      else animate(value, 0, { type: "spring", ...animationConfig, onComplete: () => value.set(0) });
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    didDrag.current = false;
    if (!interactive || !event.isPrimary || event.button !== 0) return;
    // Catch a photo that is still springing home.
    x.stop();
    y.stop();
    press.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: x.get(),
      originY: y.get(),
      dragging: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const offsetX = event.clientX - current.startX;
    const offsetY = event.clientY - current.startY;

    if (!current.dragging) {
      const touch = event.pointerType !== "mouse";
      if (Math.hypot(offsetX, offsetY) < (touch ? DRAG_SLOP.touch : DRAG_SLOP.mouse)) return;
      didDrag.current = true;
      if (touch && Math.abs(offsetY) > Math.abs(offsetX)) {
        // A vertical swipe scrolls the page (touch-action: pan-y), not the photo.
        press.current = null;
        settle();
        return;
      }
      current.dragging = true;
      // Follow from here, so passing the threshold does not make the photo jump.
      current.startX = event.clientX;
      current.startY = event.clientY;
      return;
    }

    x.set(current.originX + offsetX * DRAG_FOLLOW);
    y.set(current.originY + offsetY * DRAG_FOLLOW);
  };

  const endPress = (event: ReactPointerEvent<HTMLDivElement>, released: boolean) => {
    const current = press.current;
    if (!current || current.pointerId !== event.pointerId) return;
    press.current = null;

    const offsetX = event.clientX - current.startX;
    const offsetY = event.clientY - current.startY;
    const passedThreshold =
      Math.abs(offsetX) > sensitivity || Math.abs(offsetY) > sensitivity;

    if (released && current.dragging && interactive && passedThreshold) {
      if (onSendToBack(offsetX > sensitivity / 3 ? 1 : DEFAULT_DIRECTION, true)) return;
    }
    if (!phase) settle();
  };

  const commonStyle = {
    x,
    y,
    rotateX,
    rotateY,
    zIndex,
    pointerEvents: interactive ? ("auto" as const) : ("none" as const),
  };

  if (disableDrag) {
    return (
      <motion.div
        ref={cardRef}
        className={styles.rotateDisabled}
        style={commonStyle}
        onClick={() => enableClick && onSendToBack(DEFAULT_DIRECTION, false)}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={cardRef}
      className={styles.rotate}
      style={commonStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => endPress(event, true)}
      onPointerCancel={(event) => endPress(event, false)}
      onLostPointerCapture={(event) => endPress(event, false)}
      onClick={() => {
        if (enableClick && !didDrag.current) onSendToBack(DEFAULT_DIRECTION, false);
      }}
      data-stack-flight={phase}
    >
      {children}
    </motion.div>
  );
}

export default function Stack({
  randomRotation = false,
  sensitivity = 140,
  cards = [],
  animationConfig = { stiffness: 260, damping: 24 },
  sendToBackOnClick = false,
  autoplay = false,
  autoplayDelay = 3600,
  pauseOnHover = false,
  className,
  ariaLabel = "Drag or click to browse the photo stack",
}: StackProps) {
  const reduced = usePrefersReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const [stack, setStack] = useState(() =>
    cards.map((content, index) => ({ id: index + 1, content })),
  );

  useEffect(() => {
    setStack(cards.map((content, index) => ({ id: index + 1, content })));
  }, [cards]);

  const [flights, setFlights] = useState<Record<number, Flight>>({});
  const [pace, setPace] = useState(PACE_CALM);
  const pendingTaps = useRef(0);

  const rotations = useMemo(
    () => cards.map((_, index) => (randomRotation ? ((index * 7 + 3) % 9) - 4 : 0)),
    [cards, randomRotation],
  );

  const sendToBack = (id: number, direction: FlightDirection = DEFAULT_DIRECTION, dragged = false): boolean => {
    if (stack.length < 2) return false;
    if (!reduced) {
      // Quick taps may overlap, but always leave settled photos to look at.
      const inTheAir = Object.keys(flights).length;
      if (flights[id] || inTheAir >= Math.max(1, stack.length - 2)) {
        if (!dragged) {
          pendingTaps.current = Math.min(MAX_PENDING_TAPS, pendingTaps.current + 1);
          setPace(PACE_HURRIED);
        }
        return false;
      }
      if (inTheAir > 0) setPace((current) => Math.max(current, PACE_OVERLAPPING));
      setFlights((current) => ({ ...current, [id]: { direction, phase: "out", dragged } }));
    }
    setStack((current) => {
      if (current.length < 2) return current;
      const next = [...current];
      const index = next.findIndex((card) => card.id === id);
      if (index < 0) return current;
      const [card] = next.splice(index, 1);
      next.unshift(card);
      return next;
    });
    return true;
  };

  const tuckUnder = (id: number) => {
    setFlights((current) =>
      current[id] ? { ...current, [id]: { ...current[id], phase: "back" } } : current,
    );
  };

  const land = (id: number) => {
    setFlights((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  useEffect(() => {
    if (!reduced) return;
    pendingTaps.current = 0;
    setFlights({});
  }, [reduced]);

  useEffect(() => {
    // A photo landed or cleared: play the next remembered tap, or calm down again.
    const inTheAir = Object.keys(flights).length;
    const top = stack[stack.length - 1];
    if (pendingTaps.current > 0 && top && !flights[top.id] && inTheAir < Math.max(1, stack.length - 2)) {
      pendingTaps.current -= 1;
      sendToBack(top.id);
    } else if (inTheAir === 0 && pendingTaps.current === 0) {
      setPace(PACE_CALM);
    }
    // sendToBack reads this same flights/stack snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, stack]);

  useEffect(() => {
    if (!autoplay || reduced || stack.length < 2 || isPaused) return;

    const interval = window.setInterval(() => {
      const top = stack[stack.length - 1];
      if (top) sendToBack(top.id);
    }, autoplayDelay);

    return () => window.clearInterval(interval);
  }, [autoplay, autoplayDelay, isPaused, reduced, stack, flights]);

  const topCard = stack[stack.length - 1];

  return (
    <div
      className={cn(styles.stack, className)}
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && topCard) {
          event.preventDefault();
          sendToBack(topCard.id);
        }
      }}
      onMouseEnter={() => pauseOnHover && setIsPaused(true)}
      onMouseLeave={() => pauseOnHover && setIsPaused(false)}
    >
      {stack.map((card, index) => {
        const isTop = index === stack.length - 1;
        return (
          <CardRotate
            key={card.id}
            onSendToBack={(direction, dragged) => sendToBack(card.id, direction, dragged)}
            onFlightCleared={() => tuckUnder(card.id)}
            onFlightLanded={() => land(card.id)}
            flight={flights[card.id]}
            pace={pace}
            sensitivity={sensitivity}
            disableDrag={reduced}
            enableClick={sendToBackOnClick || reduced}
            isTop={isTop}
            // An outgoing photo already owns the back slot but stays above the pile
            // until it is clear. With two in the air, the earlier one is higher.
            zIndex={flights[card.id]?.phase === "out" ? stack.length + index + 1 : index + 1}
            animationConfig={animationConfig}
          >
            <div
              className={styles.card}
              style={{
                // Layout belongs to the slot, not the photo that occupies it.
                // Keep the front photo upright as identities cycle through.
                transform: `rotate(${reduced || isTop ? 0 : (stack.length - index - 1) * 2.6 + rotations[index]}deg) scale(${1 + index * 0.048 - stack.length * 0.048})`,
                transformOrigin: "88% 88%",
                transitionDuration: reduced ? undefined : `${Math.round(SLOT_MS / pace)}ms`,
              }}
              aria-hidden={!isTop}
            >
              {card.content}
            </div>
          </CardRotate>
        );
      })}
    </div>
  );
}
