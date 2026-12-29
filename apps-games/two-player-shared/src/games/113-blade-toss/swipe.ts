import type { GestureSink, Point } from "@web-games/two-player-core";
import { type BladeAction, THROW_MIN_SWIPE } from "@web-games/two-player-core/games/113-blade-toss";

/** Only the last stretch of the finger's path counts: a finger that rests before it lifts is a placement. */
export const SWIPE_WINDOW_MS = 110;
/** A shorter interval than this is read as this long, so two events in one frame do not read as infinite speed. */
export const MIN_INTERVAL_MS = 8;
/** A swipe must point within 60 degrees of straight ahead; a sideways sweep is the guard moving. */
export const FORWARD_SHARE = 0.5;
/** Fastest swipe the view reports (points per second). */
export const MAX_SWIPE = 6000;

export interface Sample {
  readonly point: Point;
  readonly time: number;
}

export interface Swipe {
  /** The swipe direction in the seat's frame (up is toward the rival). */
  readonly dx: number;
  readonly dy: number;
  /** Points per second. */
  readonly speed: number;
}

/** The finger's recent motion up to the newest sample, or null when it was still. */
export const swipeOf = (samples: readonly Sample[]): Swipe | null => {
  const last = samples[samples.length - 1];
  if (!last) return null;
  const recent = samples.filter((s) => s.time >= last.time - SWIPE_WINDOW_MS);
  const first = recent[0];
  if (!first || recent.length < 2) return null;
  const dx = last.point.x - first.point.x;
  const dy = last.point.y - first.point.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return null;
  const seconds = Math.max(last.time - first.time, MIN_INTERVAL_MS) / 1000;
  return { dx, dy, speed: Math.min(MAX_SWIPE, distance / seconds) };
};

/** Whether a swipe is a throw: fast enough and aimed toward the rival's end. */
export const isThrow = (swipe: Swipe | null): swipe is Swipe =>
  swipe !== null &&
  swipe.speed >= THROW_MIN_SWIPE &&
  -swipe.dy >= FORWARD_SHARE * Math.hypot(swipe.dx, swipe.dy);

/** The speed ring's fill, 0 to 1: full when a lift would throw. */
export const ringFill = (swipe: Swipe | null): number =>
  swipe === null ? 0 : Math.min(1, swipe.speed / THROW_MIN_SWIPE);

export interface BladeSinkDeps {
  /** The hand's place along its line for a finger point of the seat's frame, 0 to 1. */
  accepts?(point: Point): boolean;
  fraction(point: Point): number;
  /** The seat takes touches now (the match is playing and a person holds this seat). */
  live(): boolean;
  /** The blade is in hand, so a swipe would throw it. */
  ready(): boolean;
  submit(action: BladeAction): boolean;
  /** Told how hard the swipe in progress is, 0 to 1, and 0 when it ends. */
  onRing(fill: number): void;
}

const KEPT = 16;

/**
 * One finger per seat moves the hand and guard to the finger's x; a quick swipe toward the
 * rival's end that lifts throws the blade along the swipe.
 */
export const createBladeSink = (deps: BladeSinkDeps): GestureSink => {
  let active: { id: number; samples: Sample[] } | null = null;
  const end = (): void => {
    active = null;
    deps.onRing(0);
  };
  const track = (point: Point, time: number): void => {
    if (!active) return;
    active.samples = [...active.samples, { point, time }].slice(-KEPT);
  };
  return {
    down(id, point, time) {
      if (active !== null || !deps.live() || deps.accepts?.(point) === false) return;
      active = { id, samples: [] };
      track(point, time);
      deps.submit({ type: "move", x: deps.fraction(point) });
    },
    move(id, point, time) {
      if (!active || id !== active.id) return;
      track(point, time);
      deps.submit({ type: "move", x: deps.fraction(point) });
      deps.onRing(ringFill(swipeOf(active.samples)));
    },
    up(id, point, time) {
      if (!active || id !== active.id) return;
      track(point, time);
      const swipe = swipeOf(active.samples);
      deps.submit({ type: "move", x: deps.fraction(point) });
      if (isThrow(swipe) && deps.ready()) {
        deps.submit({ type: "throw", dx: swipe.dx, dy: swipe.dy, speed: swipe.speed });
      }
      end();
    },
    cancel(id) {
      if (active && id === active.id) end();
    },
  };
};
