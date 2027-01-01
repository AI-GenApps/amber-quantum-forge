import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import {
  COURT_L,
  COURT_W,
  GUARD_TICKS,
  type HoopsView,
  MID_Y,
  SHOT_CLOCK,
  STEPS_PER_SECOND,
  TARGET_BASKETS,
} from "@web-games/two-player-core/games/112-hoops-duel";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { sideName, sideText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;
/** Pixels of finger drag that mean full speed, as the rules say. */
export const STICK_RADIUS = 36;
/** The picture: the 100 by 190 court plus a margin on each side for the HUD. */
export const VB = { x: -30, y: -6, w: 160, h: 202 } as const;
/** How far a lofted ball is drawn above its shadow, per unit of height. */
const LOFT = 0.55;

export interface Frame {
  readonly scale: number;
  /** Pixels of free space beside the court, each side. */
  readonly margin: number;
}

/** The svg is drawn "meet" in the seat's region: one scale, centred on the court. */
export const frameFor = ({ width, height }: Size): Frame => {
  const scale = Math.max(0.01, Math.min(width / VB.w, height / VB.h));
  return { scale, margin: Math.max(0, (width - COURT_W * scale) / 2) };
};

/** A court point (units) as a point of the seat's region (pixels). */
export const toPixel = ({ width, height }: Size, frame: Frame, at: Point): Point => ({
  x: (width - VB.w * frame.scale) / 2 + (at.x - VB.x) * frame.scale,
  y: (height - VB.h * frame.scale) / 2 + (at.y - VB.y) * frame.scale,
});

/** The stick for the core: x to the right, y toward the far hoop (up the seat's screen), -1 to 1. */
export const stickToSteer = (stick: Point): Point => {
  const round = (value: number): number => Math.round(value * 100) / 100 || 0;
  return { x: round(stick.x), y: round(-stick.y) };
};

/** Seconds left on the 150 s guard, rounded up. */
export const secondsLeft = (tick: number): number =>
  Math.max(0, Math.ceil((GUARD_TICKS - tick) / STEPS_PER_SECOND));

/** How much of the shot clock has run out, 0 just picked up to 1 forced. */
export const clockUsed = (shotLeft: number): number =>
  shotLeft <= 0 ? 0 : 1 - Math.min(shotLeft, SHOT_CLOCK) / SHOT_CLOCK;

/** Basket pips: one per basket needed, filled for the baskets scored. */
export const pipsOf = (baskets: number): readonly boolean[] =>
  Array.from({ length: TARGET_BASKETS }, (_, i) => i < baskets);

/** Where the ball is drawn: the ground point lifted by its height. */
export const liftedBall = (ball: { x: number; y: number; z: number }): Point => ({
  x: ball.x,
  y: ball.y - ball.z * LOFT,
});

/** Whose half a ground point lies in, in the seat's own frame (its half is the lower one). */
export const halfOf = (y: number): "mine" | "theirs" => (y > MID_Y ? "mine" : "theirs");

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line for this seat under the score. */
export const captionFor = (
  view: HoopsView,
  seat: Seat,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
): Caption => {
  const other: Seat = seat === "p1" ? "p2" : "p1";
  if (view.over) {
    if (view.winner === "draw") return { text: seatText.aDraw, tone: "plain" };
    return view.winner === seat
      ? { text: winText(mode, seat), tone: "go" }
      : { text: winText(mode, other), tone: "warn" };
  }
  if (phase !== "playing") return { text: playText.getReady, tone: "plain" };
  if (view.phase === "pause" && view.last) {
    return view.last.scorer === seat
      ? { text: sideText(mode, seat, messageText.youBasket, messageText.basketFor), tone: "go" }
      : { text: sideText(mode, other, messageText.youBasket, messageText.basketFor), tone: "warn" };
  }
  if (isBot) return { text: playText.botPlays, tone: "plain" };
  if (view.me.carrying) return { text: messageText.liftThumb, tone: "go" };
  if (view.rival.carrying)
    return { text: fill(messageText.hasBall, { name: sideName(mode, other) }), tone: "plain" };
  if (view.ball.inFlight) return { text: messageText.inAir, tone: "plain" };
  return halfOf(view.ball.y) === "mine"
    ? { text: messageText.loose, tone: "go" }
    : { text: messageText.theirHalf, tone: "plain" };
};

const _COURT = { width: COURT_W, length: COURT_L } as const;
