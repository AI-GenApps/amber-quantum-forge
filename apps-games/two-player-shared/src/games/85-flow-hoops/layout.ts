import type { Point, Size } from "@web-games/two-player-core";
import {
  type FlowView,
  type Side,
  TANK_H,
  TANK_W,
} from "@web-games/two-player-core/games/85-flow-hoops";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;

interface Placed {
  /** Top left of the tank in region pixels, and pixels per tank unit. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface Disc {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

/** Where everything sits in one seat's region, in pixels of the seat's own upright frame. */
export interface Layout {
  readonly width: number;
  readonly height: number;
  /** This seat's own tank, large. */
  readonly tank: Placed;
  /** The rival's tank, small, in the top corner. */
  readonly mini: Placed;
  /** Centre line of the row of waiting balls under the tank. */
  readonly shelfY: number;
  /** Touches below this line press a button; above it they do nothing. */
  readonly controlsTop: number;
  readonly buttons: Readonly<Record<Side, Disc>>;
}

/** Room kept under the buttons for the line of help. */
const CAPTION_H = 44;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Lays one seat's region out: a strip for the scores, the tank, a shelf of balls, two big buttons. */
export const layoutFor = ({ width, height }: Size): Layout => {
  const strip = clamp(height * 0.16, 56, 76);
  const controls = clamp(height * 0.3, 84, 140) + 18;
  const shelf = 22;
  const room = Math.max(60, height - strip - controls - shelf);
  const scale = Math.max(0.8, Math.min((width - 16) / TANK_W, room / TANK_H));
  const tank: Placed = { x: (width - TANK_W * scale) / 2, y: strip, scale };
  const miniScale = clamp((strip - 12) / TANK_H, 0.4, 0.62);
  const mini: Placed = { x: width - 12 - TANK_W * miniScale, y: 6, scale: miniScale };
  const controlsTop = strip + TANK_H * scale + shelf;
  const floor = height - CAPTION_H;
  const r = Math.max(24, Math.min(width * 0.12, (floor - controlsTop) * 0.46));
  const cy = controlsTop + (floor - controlsTop) / 2;
  return {
    width,
    height,
    tank,
    mini,
    shelfY: strip + TANK_H * scale + shelf / 2,
    controlsTop,
    buttons: {
      left: { cx: width * 0.27, cy, r },
      right: { cx: width * 0.73, cy, r },
    },
  };
};

/**
 * The button a touch presses, in the seat's own frame: the left or right half of the control strip
 * (a generous target round each big button), nothing above it.
 */
export const hitSide = (layout: Layout, point: Point): Side | null => {
  if (point.y < layout.controlsTop || point.y > layout.height) return null;
  if (point.x < 0 || point.x > layout.width) return null;
  return point.x < layout.width / 2 ? "left" : "right";
};

/** A short-lived picture on the water: a ripple from a push, a splash from a scored ball. */
export interface Fx {
  readonly kind: "ripple" | "splash";
  readonly born: number;
  readonly x: number;
  readonly y: number;
}

const FX_LIFE = { ripple: 24, splash: 34 } as const;

/** The effects still alive at `tick`. */
export const alive = (effects: readonly Fx[], tick: number): readonly Fx[] =>
  effects.filter((fx) => tick >= fx.born && tick - fx.born < FX_LIFE[fx.kind]);

/** Share of an effect's life that has passed, 0 just born to 1 gone. */
export const age = (fx: Fx, tick: number): number =>
  Math.min(1, Math.max(0, (tick - fx.born) / FX_LIFE[fx.kind]));

/** Effects the change from `before` to `now` calls for in this seat's own tank. */
export const fxBetween = (before: FlowView, now: FlowView): readonly Fx[] => {
  const made: Fx[] = [];
  const tank = now.me;
  const spot = tank.ball ?? { x: TANK_W / 2, y: TANK_H - 4 };
  for (const side of ["left", "right"] as const) {
    if (tank.cooldown[side] > before.me.cooldown[side]) {
      made.push({ kind: "ripple", born: now.tick, x: spot.x, y: spot.y });
    }
  }
  if (tank.count > before.me.count) {
    made.push({ kind: "splash", born: now.tick, x: 50, y: 36 });
  }
  return made;
};

/** Where a flow streak of the current is after `tick` steps, wrapped across the tank. */
export const streakX = (base: number, current: number, tick: number): number => {
  const x = (base + tick * current * 0.1) % TANK_W;
  return x < 0 ? x + TANK_W : x;
};

/** A streak as a short arrow in the direction of the current. */
export const streakPath = (x: number, y: number, current: number): string => {
  const dir = current >= 0 ? 1 : -1;
  return `M${x.toFixed(2)} ${y}h${7 * dir}m${-2 * dir} -1.4l${2 * dir} 1.4l${-2 * dir} 1.4`;
};

/** Share of the way to the target, 0 to 1. */
export const progressOf = (count: number, target: number): number =>
  Math.min(1, Math.max(0, count / target));

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

export const captionFor = (view: FlowView, phase: string, isBot: boolean): Caption => {
  if (view.result !== null) {
    if (view.result === "draw") return { text: messageText.level, tone: "plain" };
    return view.result === view.you
      ? { text: messageText.goal, tone: "go" }
      : { text: messageText.theirHoop, tone: "warn" };
  }
  if (isBot) return { text: messageText.botTaps, tone: "plain" };
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: messageText.tap, tone: "plain" };
};
