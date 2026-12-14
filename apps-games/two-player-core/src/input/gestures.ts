import type { Point } from "./geometry";

/** What a seat zone feeds a gesture: positions are in the seat's own frame, time in milliseconds. */
export interface GestureSink {
  down(id: number, point: Point, time: number): void;
  move(id: number, point: Point, time: number): void;
  up(id: number, point: Point, time: number): void;
  cancel(id: number): void;
}

export const length = (v: Point): number => Math.hypot(v.x, v.y);

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

// ---------------------------------------------------------------- virtual joystick

export interface JoystickOptions {
  /** Pixels of drag that mean full tilt. */
  radius: number;
  /** Fraction of the radius (0 to 1) ignored around the centre. */
  deadzone?: number;
}

export interface JoystickValue {
  readonly active: boolean;
  /** -1 to 1, right is positive. */
  readonly x: number;
  /** -1 to 1, down is positive (screen coordinates). */
  readonly y: number;
  /** 0 to 1 after the dead zone is removed. */
  readonly magnitude: number;
  /** Direction in radians, 0 is right, positive turns clockwise on screen. */
  readonly angle: number;
}

export interface Joystick extends GestureSink {
  value(): JoystickValue;
  /** The pointer driving the stick, or null. */
  pointerId(): number | null;
  /** Where the stick was planted, for drawing the base. */
  origin(): Point | null;
}

const IDLE: JoystickValue = { active: false, x: 0, y: 0, magnitude: 0, angle: 0 };

/** A floating stick: planted where the first finger lands, tilted by how far it drags. */
export const createJoystick = (options: JoystickOptions): Joystick => {
  if (!(options.radius > 0)) throw new Error("createJoystick: radius must be positive");
  const deadzone = clamp(options.deadzone ?? 0.12, 0, 0.95);
  let id: number | null = null;
  let origin: Point | null = null;
  let current: Point | null = null;

  const value = (): JoystickValue => {
    if (id === null || !origin || !current) return IDLE;
    const dx = current.x - origin.x;
    const dy = current.y - origin.y;
    const raw = Math.min(1, Math.hypot(dx, dy) / options.radius);
    if (raw <= deadzone)
      return { active: true, x: 0, y: 0, magnitude: 0, angle: Math.atan2(dy, dx) };
    const magnitude = (raw - deadzone) / (1 - deadzone);
    const angle = Math.atan2(dy, dx);
    return {
      active: true,
      x: Math.cos(angle) * magnitude,
      y: Math.sin(angle) * magnitude,
      magnitude,
      angle,
    };
  };
  const release = (pointer: number): void => {
    if (pointer !== id) return;
    id = null;
    origin = null;
    current = null;
  };
  return {
    down(pointer, point) {
      if (id !== null) return;
      id = pointer;
      origin = point;
      current = point;
    },
    move(pointer, point) {
      if (pointer === id) current = point;
    },
    up: (pointer) => release(pointer),
    cancel: (pointer) => release(pointer),
    value,
    pointerId: () => id,
    origin: () => origin,
  };
};

// ---------------------------------------------------------------- drag-aim (pull back to launch)

export interface DragAimOptions {
  /** Pixels of pull that mean full power. */
  maxPull: number;
  /** Fraction of full power below which a release cancels the shot. */
  minPower?: number;
}

export interface AimValue {
  readonly active: boolean;
  /** The pull from where the finger landed to where it is now. */
  readonly pull: Point;
  /** The launch direction as a unit vector, opposite the pull. Zero when there is no pull. */
  readonly direction: Point;
  /** Launch angle in radians, 0 is right, positive turns clockwise on screen. */
  readonly angle: number;
  /** 0 to 1: pull length over `maxPull`. */
  readonly power: number;
}

export interface Shot {
  readonly direction: Point;
  readonly angle: number;
  readonly power: number;
}

export interface DragAim extends GestureSink {
  value(): AimValue;
  /** The shot released by the last `up`, consumed on read; null when it was cancelled or none. */
  takeShot(): Shot | null;
}

const NO_AIM: AimValue = {
  active: false,
  pull: { x: 0, y: 0 },
  direction: { x: 0, y: 0 },
  angle: 0,
  power: 0,
};

/** Slingshot aiming: touch down, pull back, release to launch the opposite way with that power. */
export const createDragAim = (options: DragAimOptions): DragAim => {
  if (!(options.maxPull > 0)) throw new Error("createDragAim: maxPull must be positive");
  const minPower = clamp(options.minPower ?? 0.08, 0, 1);
  let id: number | null = null;
  let anchor: Point | null = null;
  let current: Point | null = null;
  let shot: Shot | null = null;

  const value = (): AimValue => {
    if (id === null || !anchor || !current) return NO_AIM;
    const pull = { x: current.x - anchor.x, y: current.y - anchor.y };
    const len = length(pull);
    if (len === 0) return { ...NO_AIM, active: true };
    const direction = { x: -pull.x / len, y: -pull.y / len };
    return {
      active: true,
      pull,
      direction,
      angle: Math.atan2(direction.y, direction.x),
      power: Math.min(1, len / options.maxPull),
    };
  };
  return {
    down(pointer, point) {
      if (id !== null) return;
      id = pointer;
      anchor = point;
      current = point;
      shot = null;
    },
    move(pointer, point) {
      if (pointer === id) current = point;
    },
    up(pointer, point) {
      if (pointer !== id) return;
      current = point;
      const aim = value();
      shot =
        aim.power >= minPower
          ? { direction: aim.direction, angle: aim.angle, power: aim.power }
          : null;
      id = null;
      anchor = null;
      current = null;
    },
    cancel(pointer) {
      if (pointer !== id) return;
      id = null;
      anchor = null;
      current = null;
      shot = null;
    },
    value,
    takeShot() {
      const out = shot;
      shot = null;
      return out;
    },
  };
};

// ---------------------------------------------------------------- swipe

export type SwipeDirection = "left" | "right" | "up" | "down";

export interface SwipeOptions {
  /** Shortest travel that counts as a swipe, in pixels. */
  minDistance?: number;
  /** Longest touch that counts as a swipe, in milliseconds. */
  maxDurationMs?: number;
}

export interface Swipe {
  readonly direction: SwipeDirection;
  readonly dx: number;
  readonly dy: number;
  readonly distance: number;
  readonly durationMs: number;
  /** Pixels per millisecond. */
  readonly velocity: number;
  /** Radians, 0 is right, positive turns clockwise on screen. */
  readonly angle: number;
}

export interface SwipeDetector extends GestureSink {
  /** The swipe completed by the last `up`, consumed on read. */
  takeSwipe(): Swipe | null;
}

/** Classifies a swipe from where a finger landed and where it lifted. */
export const classifySwipe = (
  from: Point,
  to: Point,
  durationMs: number,
  options: SwipeOptions = {},
): Swipe | null => {
  const minDistance = options.minDistance ?? 36;
  const maxDuration = options.maxDurationMs ?? 600;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance < minDistance || durationMs > maxDuration) return null;
  const direction: SwipeDirection =
    Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
  return {
    direction,
    dx,
    dy,
    distance,
    durationMs,
    velocity: distance / Math.max(1, durationMs),
    angle: Math.atan2(dy, dx),
  };
};

export const createSwipeDetector = (options: SwipeOptions = {}): SwipeDetector => {
  const starts = new Map<number, { point: Point; time: number }>();
  let last: Swipe | null = null;
  return {
    down(id, point, time) {
      starts.set(id, { point, time });
    },
    move: () => undefined,
    up(id, point, time) {
      const start = starts.get(id);
      starts.delete(id);
      if (start) last = classifySwipe(start.point, point, time - start.time, options);
    },
    cancel: (id) => void starts.delete(id),
    takeSwipe() {
      const out = last;
      last = null;
      return out;
    },
  };
};

// ---------------------------------------------------------------- tap-mash counter

export interface TapMash {
  /** Registers a tap at `time` milliseconds. */
  tap(time: number): void;
  /** Taps since the last reset. */
  count(): number;
  /** Taps per second over the last `windowMs`, as of `now`. */
  rate(now: number): number;
  reset(): void;
}

export const createTapMash = (windowMs = 1000): TapMash => {
  if (!(windowMs > 0)) throw new Error("createTapMash: windowMs must be positive");
  let total = 0;
  let times: number[] = [];
  return {
    tap(time) {
      total += 1;
      times.push(time);
    },
    count: () => total,
    rate(now) {
      times = times.filter((t) => t > now - windowMs && t <= now);
      return (times.length * 1000) / windowMs;
    },
    reset() {
      total = 0;
      times = [];
    },
  };
};

/** A sink that turns every finger-down into a tap. */
export const tapSink = (mash: TapMash): GestureSink => ({
  down: (_id, _point, time) => mash.tap(time),
  move: () => undefined,
  up: () => undefined,
  cancel: () => undefined,
});
