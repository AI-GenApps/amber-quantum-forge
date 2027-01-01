import type { MatchMode, Point, Size } from "@web-games/two-player-core";
import {
  type BallView,
  DASH_COOLDOWN_TICKS,
  DASH_TICKS,
  POOL_H,
  POOL_W,
} from "@web-games/two-player-core/games/111-beach-ball";
import { fill } from "../../i18n";
import { sideName } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;
/** Pixels of finger drag that mean full speed, as the rules say. */
export const STICK_RADIUS = 36;
/** A tap is a touch shorter than this (ms) that travels less than `TAP_TRAVEL` pixels. */
const TAP_MS = 180;
const TAP_TRAVEL = 8;

/** The room kept on each side of the pool, in pixels, for the clock and the caption. */
export const SIDE_ROOM = 70;

export interface PoolFrame {
  /** Pixels per pool unit. */
  readonly scale: number;
  /** Visible area in pool units; the 100 by 160 pool sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

/** One seat's picture of the whole pool, upright, with lawn running past the side walls. */
export const frameFor = ({ width, height }: Size): PoolFrame => {
  const scale = Math.max(0.5, Math.min((width - SIDE_ROOM * 2) / POOL_W, height / POOL_H));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - POOL_W) / 2;
  const top = -(high - POOL_H) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A pool point as pixels in the seat's region. */
export const toPixel = (frame: PoolFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The stick for the core: x to the right, y toward the top of the seat's screen, -1 to 1. */
export const stickToSteer = (stick: Point): Point => {
  const round = (value: number): number => Math.round(value * 100) / 100 || 0;
  return { x: round(stick.x), y: round(-stick.y) };
};

/** True for a touch that was short and barely moved: a tap, which dashes. */
export const isTap = (downAt: number, upAt: number, travel: number): boolean =>
  upAt - downAt < TAP_MS && travel < TAP_TRAVEL;

/** The dash ring: how much of the cooldown has passed, 0 just dashed to 1 ready again. */
export const dashReady = (cooldown: number): number =>
  1 - Math.min(Math.max(cooldown, 0), DASH_COOLDOWN_TICKS) / DASH_COOLDOWN_TICKS;

/** How much of the burst is still running, 1 just started to 0 over. */
export const dashLeft = (dash: number): number =>
  Math.min(Math.max(dash, 0), DASH_TICKS) / DASH_TICKS;

/** Seconds left on the round clock, rounded up. */
export const secondsLeft = (ticks: number): number => Math.ceil(Math.max(0, ticks) / 60);

/** A wavy stripe across the pool as a path: `waves` humps of `amp` units, at height `y`. */
export const wavePath = (y: number, amp: number, waves: number): string => {
  const step = POOL_W / (waves * 2);
  let d = `M0 ${y}`;
  for (let i = 0; i < waves * 2; i += 1) {
    d += `Q${((i + 0.5) * step).toFixed(2)} ${y + (i % 2 === 0 ? -amp : amp)} ${((i + 1) * step).toFixed(2)} ${y}`;
  }
  return d;
};

/** One spoke of the beach ball: a wedge from the centre between two angles, radius `r`. */
export const panelPath = (r: number, from: number, to: number): string => {
  const a = { x: Math.cos(from) * r, y: Math.sin(from) * r };
  const b = { x: Math.cos(to) * r, y: Math.sin(to) * r };
  return `M0 0L${a.x.toFixed(3)} ${a.y.toFixed(3)}A${r} ${r} 0 0 1 ${b.x.toFixed(3)} ${b.y.toFixed(3)}Z`;
};

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line under the pool for this seat. */
export const captionFor = (
  view: BallView,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
): Caption => {
  if (view.result !== null) {
    if (view.result === "draw") return { text: messageText.replay, tone: "plain" };
    const mine = view.result === view.you;
    const name = sideName(mode, view.result);
    const tone = mine ? "go" : "warn";
    if (view.clockLeft === 0) return { text: fill(messageText.roundTo, { name }), tone };
    return { text: fill(messageText.goalFor, { name }), tone };
  }
  if (isBot) return { text: messageText.botSwims, tone: "plain" };
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: messageText.drag, tone: "plain" };
};
