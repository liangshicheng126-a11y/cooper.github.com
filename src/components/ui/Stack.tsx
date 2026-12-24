"use client";

import type { ReactNode } from "react";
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
  onSendToBack: (direction: FlightDirection, dragged: boolean) => void;
  onFlightCleared: () => void;
  onFlightLanded: () => void;
  flight?: Flight;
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
const FLIGHT_TURN_DEG = 34;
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
  const flightCallbacks = useRef({ onFlightCleared, onFlightLanded });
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
    if (!phase) return;
    // Starting after the reorder avoids competing with Framer's drag-end animation.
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
    let active = true;
    void Promise.all([moveX, moveY]).then(() => {
      if (!active) return;
      if (out) flightCallbacks.current.onFlightCleared();
      else flightCallbacks.current.onFlightLanded();
    });
    return () => {
      active = false;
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

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: { offset: { x: number; y: number } }) => {
    const passedThreshold =
      Math.abs(info.offset.x) > sensitivity || Math.abs(info.offset.y) > sensitivity;

    x.stop();
    y.stop();
    if (passedThreshold) {
      onSendToBack(info.offset.x > sensitivity / 3 ? 1 : DEFAULT_DIRECTION, true);
    } else {
      animate(x, 0, { type: "spring", ...animationConfig });
      animate(y, 0, { type: "spring", ...animationConfig });
    }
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
      drag={interactive}
      dragMomentum={false}
      dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
      dragElastic={0.58}
      whileTap={{ cursor: "grabbing" }}
      onPointerDownCapture={() => {
        didDrag.current = false;
      }}
      onDrag={() => {
        didDrag.current = true;
      }}
      onDragEnd={handleDragEnd}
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

  const rotations = useMemo(
    () => cards.map((_, index) => (randomRotation ? ((index * 7 + 3) % 9) - 4 : 0)),
    [cards, randomRotation],
  );

  const sendToBack = (id: number, direction: FlightDirection = DEFAULT_DIRECTION, dragged = false) => {
    if (!reduced) {
      // Quick taps may overlap, but always leave settled photos to look at.
      if (flights[id] || Object.keys(flights).length >= Math.max(1, stack.length - 2)) return;
      if (stack.length > 1) {
        setFlights((current) => ({ ...current, [id]: { direction, phase: "out", dragged } }));
      }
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
    if (reduced) setFlights({});
  }, [reduced]);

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
