import type { MatchMode, Seat } from "@web-games/two-player-core";
import {
  COOLDOWN_TICKS,
  MEADOW_H,
  MEADOW_W,
  SLIDE_MAX,
  SLIDE_MIN,
  TARGET_POINTS,
} from "@web-games/two-player-core/games/51-frog-flies";
import { resultText } from "../../kits/messages/result";
import { sideText } from "../../shell/seats";
import { text as gameText } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_DARK = { p1: "#B8402F", p2: "#2A63B5" } as const;
export const SEAT_BELLY = { p1: "#FFD9B8", p2: "#CFE6FF" } as const;
export const POINT_GOAL = TARGET_POINTS;
/** A tap shorter than this many milliseconds and nearer than this many pixels is a shot. */
export const TAP_MS = 180;
export const TAP_PX = 8;

/** Pixels at the top of a seat's region kept free for the score strip. */
const HUD_PX = 50;

export interface Frame {
  /** Pixels per meadow unit. */
  scale: number;
  /** The visible width and height in meadow units. */
  vw: number;
  vh: number;
  /** Where the meadow's top-left corner sits, in meadow units from the view box origin. */
  x0: number;
  y0: number;
  /** The SVG view box, with the meadow centred in the space under the score strip. */
  viewBox: string;
}

/** Fits the whole 100 x 160 meadow into one seat's region, upright, you at the bottom. */
export const frameFor = (size: { width: number; height: number }, online = false): Frame => {
  const hud = online ? 0 : HUD_PX;
  const scale = Math.max(
    0.5,
    Math.min(size.width / MEADOW_W, (size.height - hud) / (MEADOW_H + (online ? 24 : 0))),
  );
  const vw = size.width / scale;
  const vh = size.height / scale;
  const left = (vw - MEADOW_W) / 2;
  const top = (hud + (size.height - hud - MEADOW_H * scale) / 2) / scale;
  return { scale, vw, vh, x0: -left, y0: -top, viewBox: `${-left} ${-top} ${vw} ${vh}` };
};

/** Where a meadow point lands in the seat's pixel frame. */
export const toPixels = (frame: Frame, p: { x: number; y: number }): { x: number; y: number } => ({
  x: (p.x - frame.x0) * frame.scale,
  y: (p.y - frame.y0) * frame.scale,
});

/** The meadow x under a pixel x of the seat's region, clamped to the meadow. */
export const meadowX = (frame: Frame, pixelX: number): number =>
  Math.min(MEADOW_W, Math.max(0, pixelX / frame.scale + frame.x0));

/** The frog's own limits, for the target marker. */
export const clampSlide = (x: number): number => Math.min(SLIDE_MAX, Math.max(SLIDE_MIN, x));

/** Share of the cooldown still to run, 0 (ready) to 1. */
export const cooldownShare = (steps: number): number =>
  Math.min(1, Math.max(0, steps / COOLDOWN_TICKS));

export const seatName = (seat: Seat): string => (seat === "p1" ? gameText.coral : gameText.blue);

export interface Words {
  text: string;
  tone: "info" | "good" | "warn";
}

/** The line shown under the score. */
export const wordsFor = (
  result: Seat | "draw" | null,
  seat: Seat,
  isBot: boolean,
  phase: string,
  stunned: boolean,
  touched: boolean,
  mode: MatchMode = "friend",
): Words => {
  if (result === "draw") return { text: gameText.drawn, tone: "info" };
  if (result !== null) {
    if (isBot)
      return { text: result === seat ? gameText.botWins : gameText.botLoses, tone: "info" };
    return {
      text: sideText(mode, result, resultText.youWin, resultText.wins),
      tone: result === seat ? "good" : "warn",
    };
  }
  if (isBot) return { text: gameText.botHops, tone: "info" };
  if (phase === "countdown") return { text: gameText.getReady, tone: "info" };
  if (stunned) return { text: gameText.dizzy, tone: "warn" };
  return {
    text: touched ? gameText.flick : gameText.slide,
    tone: "info",
  };
};
