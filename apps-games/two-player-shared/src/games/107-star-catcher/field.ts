import type { Point, Size } from "@web-games/two-player-core";
import {
  COMET_RADIUS,
  COMET_SPEED,
  HEIGHT,
  STUN_STEPS,
  WIDTH,
} from "@web-games/two-player-core/games/107-star-catcher";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;
/** Pixels of finger drag that mean full stick, as the rules say. */
export const STICK_RADIUS = 36;

export interface FieldFrame {
  /** Pixels per field unit. */
  readonly scale: number;
  /** Visible area in field units; the 100 by 160 field sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

/** One seat's picture of the whole field, upright, with the dark space running past its walls. */
export const frameFor = ({ width, height }: Size): FieldFrame => {
  const scale = Math.max(0.5, Math.min(width / WIDTH, height / HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - WIDTH) / 2;
  const top = -(high - HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A field point as pixels in the seat's region. */
export const toPixel = (frame: FieldFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The stick for the core: x to the right, y toward the far side (up the screen), -1 to 1. */
export const stickToSteer = (stick: Point): Point => {
  const round = (value: number): number => Math.round(value * 100) / 100 || 0;
  return { x: round(stick.x), y: round(-stick.y) };
};

export interface Diamond {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly drift: number;
  readonly tone: number;
}

/** A fixed scatter of small diamonds (a simple seeded generator, so every seat draws the same sky). */
export const scatter = (count: number): readonly Diamond[] => {
  let seed = 20_107;
  const next = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  return Array.from({ length: count }, () => ({
    x: next(),
    y: next(),
    size: 0.5 + next() * 0.9,
    drift: 0.01 + next() * 0.035,
    tone: Math.floor(next() * 3),
  }));
};

export const DIAMONDS = scatter(40);

/** Where a diamond is after `tick` steps: a slow downward drift that wraps, none when `still`. */
export const diamondAt = (
  diamond: Diamond,
  frame: FieldFrame,
  tick: number,
  still: boolean,
): Point => ({
  x: frame.left + diamond.x * frame.wide,
  y: frame.top + ((diamond.y * frame.high + (still ? 0 : tick * diamond.drift)) % frame.high),
});

/** The diamond as a path around its centre. */
export const diamondPath = (at: Point, size: number): string =>
  `M${at.x} ${at.y - size}L${at.x + size * 0.65} ${at.y}L${at.x} ${at.y + size}L${at.x - size * 0.65} ${at.y}Z`;

/** A five-point star as a path, `outer` and `inner` radii around (x, y), upright. */
export const starPath = (x: number, y: number, outer: number, inner = outer * 0.45): string => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(x + Math.cos(angle) * radius).toFixed(3)} ${(y + Math.sin(angle) * radius).toFixed(3)}`;
  });
  return `M${points.join("L")}Z`;
};

/** The teardrop tail of a comet: a tapered shape from the head back along its motion. */
export const tailPath = (x: number, y: number, vx: number, vy: number): string => {
  const speed = Math.hypot(vx, vy);
  const ux = speed < 2 ? 0 : vx / speed;
  const uy = speed < 2 ? 1 : vy / speed;
  const length = COMET_RADIUS * 1.4 + (Math.min(speed, COMET_SPEED) / COMET_SPEED) * 11;
  const px = -uy * COMET_RADIUS * 0.95;
  const py = ux * COMET_RADIUS * 0.95;
  const end = { x: x - ux * length, y: y - uy * length };
  return `M${(x + px).toFixed(3)} ${(y + py).toFixed(3)}L${end.x.toFixed(3)} ${end.y.toFixed(3)}L${(x - px).toFixed(3)} ${(y - py).toFixed(3)}Z`;
};

/** Seconds until a swallowed comet is back, rounded up to a tenth. */
export const backIn = (stun: number): number =>
  Math.ceil((Math.min(stun, STUN_STEPS) / 60) * 10) / 10;

/** Share of the stun that has passed, 0 just swallowed to 1 about to return. */
export const stunProgress = (stun: number): number => 1 - Math.min(stun, STUN_STEPS) / STUN_STEPS;

export const pipsOf = (stars: number, target: number): readonly boolean[] =>
  Array.from({ length: target }, (_, index) => index < stars);
