/**
 * Turns raw wheel events into single steps: one turn of a mouse wheel, or one swipe on a
 * trackpad together with its glide, counts once however many events the browser sends for it.
 */

/** A pause this long between two events means the hand started over. */
const PAUSE_MS = 200;
/** While the wheel keeps turning without a pause, a new step may follow after this long. */
const REPEAT_MS = 420;
/** Smallest travel that counts, so a finger resting on a trackpad does nothing. One slow Mac wheel click is 4px. */
const MIN_TRAVEL = 4;

export type WheelStep = {
  /** 1 = down, -1 = up, 0 = sideways or zooming: leave the event alone. */
  direction: -1 | 0 | 1;
  /** Distance in px, for judging where an ordinary scroll would end up. */
  delta: number;
  /** A new step starts with this event. */
  step: boolean;
  /** Comes from a mouse wheel with clicks, not from a trackpad. */
  clicks: boolean;
};

export function createWheelSteps(): (event: WheelEvent) => WheelStep {
  let lastTime = -Infinity;
  let lastDirection = 0;
  let stepTime = -Infinity;
  let travel = 0;
  let waiting = true;
  /** Slowest speed since the last step: a second swipe stands out against a fading glide. */
  let slowest = Infinity;

  return (event) => {
    const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
    const delta = event.deltaY * unit;
    if (!delta || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      return { direction: 0, delta: 0, step: false, clicks: false };
    }

    const size = Math.abs(delta);
    const direction = delta > 0 ? 1 : -1;
    const now = event.timeStamp;
    const legacy = Math.abs((event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0);
    // A wheel with clicks keeps an even speed. Trackpads report exactly 3 × deltaY here, which can also hit 120.
    const clicks =
      event.deltaMode === 1 || (legacy >= 120 && legacy % 120 === 0 && Math.abs(legacy - size * 3) > 1);

    if (now - lastTime > PAUSE_MS || direction !== lastDirection) {
      waiting = true;
      travel = 0;
    } else if (!waiting) {
      if (now - stepTime < REPEAT_MS) slowest = size;
      else if (clicks || size > slowest * 2 + 8) {
        waiting = true;
        travel = 0;
      } else slowest = Math.min(slowest, size);
    }
    lastTime = now;
    lastDirection = direction;

    travel += size;
    const step = waiting && travel >= MIN_TRAVEL;
    if (step) {
      waiting = false;
      stepTime = now;
      slowest = size;
    }
    return { direction, delta, step, clicks };
  };
}
