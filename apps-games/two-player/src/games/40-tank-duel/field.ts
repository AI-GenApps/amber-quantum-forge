import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  HEIGHT,
  IMMUNE_TICKS,
  RELOAD_TICKS,
  type Rock,
  WIDTH,
} from "@web-games/two-player-core/games/40-tank-duel";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

/** Pixels of finger drag that mean full stick, as the rules say. */
export const STICK_RADIUS = 36;

/** The room kept on each side of the arena, in pixels, for the HP pills and the hint. */
export const SIDE_ROOM = 70;

/** The picture of the arena for one seat: the 100 by 160 arena in the middle of its region. */
export interface ArenaFrame {
  /** Pixels per arena unit. */
  readonly scale: number;
  /** Visible area in arena units; the arena sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

export const frameFor = ({ width, height }: Size): ArenaFrame => {
  const scale = Math.max(0.5, Math.min((width - SIDE_ROOM * 2) / WIDTH, height / HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - WIDTH) / 2;
  const top = -(high - HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** An arena point as pixels in the seat's region. */
export const toPixel = (frame: ArenaFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

export const degrees = (radians: number): number => (radians * 180) / Math.PI;

export type StickSide = "move" | "aim";

/** Two sticks: the left half of the seat's region moves, the right half aims. One stick: all moves. */
export const sideOf = (x: number, width: number, oneStick: boolean): StickSide =>
  oneStick || x < width / 2 ? "move" : "aim";

/** Where the faint stick rings wait while no thumb is down (pixels in the region). */
export const ghostAt = (side: StickSide, size: Size, oneStick: boolean): Point => ({
  x: size.width * (oneStick ? 0.5 : side === "move" ? 0.2 : 0.8),
  y: size.height * 0.72,
});

/** The share of the reload that is done: 0 just fired, 1 ready. */
export const reloadShare = (reload: number): number =>
  1 - Math.min(Math.max(reload, 0), RELOAD_TICKS) / RELOAD_TICKS;

/** Steps since the last shell left the barrel, or null when it is not a fresh shot. */
export const sinceShot = (reload: number): number | null => {
  const age = RELOAD_TICKS - reload;
  return reload > 0 && age >= 0 && age < 6 ? age : null;
};

/** Steps since the last hit, or null when no hit is fresh. */
export const sinceHit = (immune: number): number | null => {
  const age = IMMUNE_TICKS - immune;
  return immune > 0 && age >= 0 && age < 10 ? age : null;
};

/** A lumpy rock outline: a ring of points around the centre with a stable wobble per rock. */
export const rockPath = (rock: Rock): string => {
  const sides = 9;
  const points = Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2 + rock.x * 0.07;
    const wobble = 0.86 + 0.14 * Math.sin(i * 2.3 + rock.y * 0.11);
    return `${(rock.x + Math.cos(angle) * rock.r * wobble).toFixed(2)} ${(rock.y + Math.sin(angle) * rock.r * wobble).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
};

/** A hexagon around (x, y), the shape of a start pad. */
export const hexPath = (x: number, y: number, r: number): string =>
  `M${Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return `${(x + Math.cos(angle) * r).toFixed(2)} ${(y + Math.sin(angle) * r).toFixed(2)}`;
  }).join("L")}Z`;

/** Hit points as pips, filled from the left. */
export const pipsOf = (hp: number, total = 3): readonly boolean[] =>
  Array.from({ length: total }, (_, i) => i < hp);
