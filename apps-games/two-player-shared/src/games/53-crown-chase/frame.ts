import type { Seat } from "@web-games/two-player-core";
import { GOAL_TICKS, YARD_H, YARD_W } from "@web-games/two-player-core/games/53-crown-chase";
import { text as gameText } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_DARK = { p1: "#B8402F", p2: "#2A63B5" } as const;
/** Pixels each side of the yard kept free for the hold-time meters. */
const MARGIN_PX = 44;
/** Pixels of stick drag for full speed, as the rules say. */
export const STICK_RADIUS = 36;

export interface Frame {
  /** Pixels per yard unit. */
  scale: number;
  /** The SVG view box, in yard units, with the yard centred in the seat region. */
  viewBox: string;
  /** The visible width and height in yard units. */
  vw: number;
  vh: number;
}

/** Fits the whole 100 x 160 yard into one seat's region, upright, with room for the meters. */
export const frameFor = (size: { width: number; height: number }): Frame => {
  const scale = Math.max(
    0.5,
    Math.min(Math.max(0, size.width - 2 * MARGIN_PX) / YARD_W, size.height / YARD_H),
  );
  const vw = size.width / scale;
  const vh = size.height / scale;
  return {
    scale,
    vw,
    vh,
    viewBox: `${-(vw - YARD_W) / 2} ${-(vh - YARD_H) / 2} ${vw} ${vh}`,
  };
};

/** Where a yard point lands in the seat's pixel frame. */
export const toPixels = (frame: Frame, p: { x: number; y: number }): { x: number; y: number } => ({
  x: (p.x + (frame.vw - YARD_W) / 2) * frame.scale,
  y: (p.y + (frame.vh - YARD_H) / 2) * frame.scale,
});

/** Hold time as seconds with one decimal: 450 steps is "7.5s". */
export const seconds = (steps: number): string => `${(steps / 60).toFixed(1)}s`;

/** Share of the 15 s goal banked, 0 to 1. */
export const goalShare = (steps: number): number => Math.min(1, Math.max(0, steps / GOAL_TICKS));

export const seatName = (seat: Seat): string => (seat === "p1" ? gameText.coral : gameText.blue);

export interface HeadingMemory {
  angle: number;
}

/** Degrees to turn an upright runner so its front faces the direction (dx, dy); keeps the last when still. */
export const headingOf = (dx: number, dy: number, memory: HeadingMemory, still = 0.05): number => {
  if (Math.hypot(dx, dy) >= still) memory.angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return memory.angle;
};

export interface Words {
  text: string;
  tone: "info" | "good" | "warn";
}

/** The line shown at the top of the seat. */
export const wordsFor = (
  holder: "you" | "rival" | null,
  isBot: boolean,
  phase: string,
  planted: boolean,
): Words => {
  if (isBot) return { text: gameText.botRuns, tone: "info" };
  if (phase === "countdown") return { text: gameText.getReady, tone: "info" };
  if (holder === "you") return { text: gameText.keep, tone: "good" };
  if (holder === "rival") return { text: gameText.steal, tone: "warn" };
  return { text: planted ? gameText.grab : gameText.press, tone: "info" };
};
