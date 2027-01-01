import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  type Deck,
  SQUEEZE_START_TICKS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@web-games/two-player-core/games/104-bumper-arena";
import { fill } from "../../i18n";
import { text } from "./messages";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

/** Pixels of finger drag that mean full speed, as the rules say. */
export const STICK_RADIUS = 36;

/** The picture of the world for one seat: the 100 by 160 world in the middle of its region. */
export interface WorldFrame {
  /** Pixels per world unit. */
  readonly scale: number;
  /** Visible area in world units; the world sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

export const frameFor = ({ width, height }: Size): WorldFrame => {
  const scale = Math.max(0.5, Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - WORLD_WIDTH) / 2;
  const top = -(high - WORLD_HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A world point as pixels in the seat's region. */
export const toPixel = (frame: WorldFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

export const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** Seconds until the deck starts to shrink, rounded up, or 0 once it has. */
export const squeezeIn = (time: number): number =>
  Math.max(0, Math.ceil(SQUEEZE_START_TICKS / 60 - time));

/** The note above the deck: the squeeze to come, or the squeeze under way. */
export const squeezeNote = (time: number): string => {
  const wait = squeezeIn(time);
  return wait > 0 ? fill(text.shrinksIn, { seconds: wait }) : text.shrinking;
};

/** The heading of a cart: along its velocity once it moves, else the last heading it had. */
export const headingOf = (vx: number, vy: number, last: number): number =>
  Math.hypot(vx, vy) > 4 ? Math.atan2(vy, vx) : last;

export interface Buoy {
  readonly x: number;
  readonly y: number;
}

/** Where the buoys sit on the rope: near each corner and at the middle of each side. */
export const buoysOf = (deck: Deck): readonly Buoy[] => {
  const inset = deck.corner * 0.3;
  const hx = deck.hx + 1.2;
  const hy = deck.hy + 1.2;
  return [
    { x: deck.x - hx + inset, y: deck.y - hy + inset },
    { x: deck.x + hx - inset, y: deck.y - hy + inset },
    { x: deck.x - hx + inset, y: deck.y + hy - inset },
    { x: deck.x + hx - inset, y: deck.y + hy - inset },
    { x: deck.x - hx, y: deck.y },
    { x: deck.x + hx, y: deck.y },
    { x: deck.x, y: deck.y - hy },
    { x: deck.x, y: deck.y + hy },
  ];
};

/** The planks as the y of each seam from the top of the deck to its bottom. */
export const seamsOf = (deck: Deck, gap = 8): readonly number[] => {
  const rows = Math.ceil((deck.hy * 2) / gap) - 1;
  return Array.from({ length: rows }, (_, i) => deck.y - deck.hy + (i + 1) * gap);
};

export interface Ripple {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly delay: number;
}

/** A fixed scatter of ripples on the water (a small seeded generator, so every seat draws the same). */
export const ripples = (count: number): readonly Ripple[] => {
  let seed = 104_104;
  const next = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  return Array.from({ length: count }, () => ({
    x: next() * WORLD_WIDTH,
    y: next() * WORLD_HEIGHT,
    size: 4 + next() * 5,
    delay: next() * 4,
  }));
};

export const RIPPLES = ripples(16);
