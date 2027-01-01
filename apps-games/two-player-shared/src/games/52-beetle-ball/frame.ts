import type { MatchMode, Seat } from "@web-games/two-player-core";
import {
  ARENA_H,
  ARENA_W,
  type BeetleView,
  WARN_R,
} from "@web-games/two-player-core/games/52-beetle-ball";
import { fill } from "../../i18n";
import { sideName } from "../../shell/seats";
import { text as gameText } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_DARK = { p1: "#B8402F", p2: "#2A63B5" } as const;
/** Pixels of stick drag for full speed, as the rules say. */
export const STICK_RADIUS = 36;
/** The ball counts as moving (and leaves dust) above this speed, in units per second. */
export const DUST_SPEED = 14;

/** Pixels at the top of a seat's region kept free for the score strip. */
const HUD_PX = 50;

export interface Frame {
  /** Pixels per arena unit. */
  scale: number;
  /** The visible width and height in arena units. */
  vw: number;
  vh: number;
  /** Where the arena's top-left corner sits, in arena units from the view box origin. */
  x0: number;
  y0: number;
  /** The SVG view box, with the arena centred in the space under the score strip. */
  viewBox: string;
}

/** Fits the whole 100 x 160 arena into one seat's region, upright, your base at the bottom. */
export const frameFor = (size: { width: number; height: number }): Frame => {
  const scale = Math.max(0.5, Math.min(size.width / ARENA_W, (size.height - HUD_PX) / ARENA_H));
  const vw = size.width / scale;
  const vh = size.height / scale;
  const left = (vw - ARENA_W) / 2;
  const top = (HUD_PX + (size.height - HUD_PX - ARENA_H * scale) / 2) / scale;
  return { scale, vw, vh, x0: -left, y0: -top, viewBox: `${-left} ${-top} ${vw} ${vh}` };
};

/** Where an arena point lands in the seat's pixel frame. */
export const toPixels = (frame: Frame, p: { x: number; y: number }): { x: number; y: number } => ({
  x: (p.x - frame.x0) * frame.scale,
  y: (p.y - frame.y0) * frame.scale,
});

export const seatName = (seat: Seat): string => (seat === "p1" ? gameText.coral : gameText.blue);

/** Seconds left on the round clock, rounded up: 2400 steps is "40". */
export const secondsLeft = (steps: number): number => Math.ceil(Math.max(0, steps) / 60);

export interface HeadingMemory {
  angle: number;
}

/** Degrees to turn an upright beetle so its head faces (dx, dy); keeps the last heading when still. */
export const headingOf = (dx: number, dy: number, memory: HeadingMemory, still = 2): number => {
  if (Math.hypot(dx, dy) >= still) memory.angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return memory.angle;
};

/** 0 (far) to 1 (right at the mite's edge): how loudly a mite warns a beetle at `distance`. */
export const warning = (distance: number): number =>
  Math.min(1, Math.max(0, (WARN_R + 10 - distance) / 10));

/** The strongest warning any mite gives either beetle. */
export const alarmOf = (view: BeetleView, mite: { x: number; y: number }): number =>
  Math.max(
    warning(Math.hypot(view.me.x - mite.x, view.me.y - mite.y)),
    warning(Math.hypot(view.rival.x - mite.x, view.rival.y - mite.y)),
  );

export interface Words {
  text: string;
  tone: "info" | "good" | "warn";
}

/** The line shown under the clock. */
export const wordsFor = (
  result: Seat | "draw" | null,
  seat: Seat,
  isBot: boolean,
  phase: string,
  stunned: boolean,
  touched: boolean,
  mode: MatchMode = "friend",
): Words => {
  if (result === "draw") return { text: gameText.tie, tone: "info" };
  if (result !== null) {
    if (isBot)
      return { text: result === seat ? gameText.botScored : gameText.youScored, tone: "info" };
    return result === seat
      ? { text: gameText.goal, tone: "good" }
      : { text: fill(gameText.scored, { name: sideName(mode, result) }), tone: "warn" };
  }
  if (isBot) return { text: gameText.botPushes, tone: "info" };
  if (phase === "countdown") return { text: gameText.getReady, tone: "info" };
  if (stunned) return { text: gameText.scared, tone: "warn" };
  return { text: touched ? gameText.push : gameText.press, tone: "info" };
};
