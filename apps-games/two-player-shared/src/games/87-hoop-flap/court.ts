import type { MatchPhase, Seat } from "@web-games/two-player-core";
import {
  BALL_RADIUS,
  BASKETS_TO_WIN,
  COURT_H,
  COURT_W,
  type HoopView,
} from "@web-games/two-player-core/games/87-hoop-flap";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

/** The drawing is the court plus a floor band under it. */
const FLOOR_H = 10;
export const SCENE = { width: COURT_W, height: COURT_H + FLOOR_H } as const;
export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
/** A flap shows when the vertical speed jumps up by more than this between two draws. */
const FLAP_JUMP = 150;

/** Where the scene sits inside a region of `size` pixels (fitted and centred). */
export const sceneFit = (size: { width: number; height: number }) => {
  const scale = Math.min(size.width / SCENE.width, size.height / SCENE.height);
  return {
    scale,
    left: (size.width - SCENE.width * scale) / 2,
    top: (size.height - SCENE.height * scale) / 2,
  };
};

/** A court point as a pixel point of the seat region, for particles. */
export const courtToRegion = (
  size: { width: number; height: number },
  point: { x: number; y: number },
): { x: number; y: number } => {
  const fit = sceneFit(size);
  return { x: fit.left + point.x * fit.scale, y: fit.top + point.y * fit.scale };
};

/** True when the ball got a flap between two draws (a bounce off the floor does not count). */
export const flapped = (
  before: { y: number; vy: number } | null,
  now: { y: number; vy: number },
): boolean =>
  before !== null && now.vy < before.vy - FLAP_JUMP && now.y < COURT_H - BALL_RADIUS - 1;

export interface Label {
  readonly text: string;
  readonly tone: "plain" | "won" | "lost";
}

/** The line under the court: what to do, or how the match ended. */
export const labelFor = (
  view: Pick<HoopView, "winner" | "you">,
  phase: MatchPhase,
  isBot: boolean,
  rival: string = seatText.blue,
): Label => {
  if (view.winner === "draw") return { text: playText.deadHeat, tone: "plain" };
  if (view.winner !== null) {
    return view.winner === view.you
      ? { text: fill(messageText.first, { goal: BASKETS_TO_WIN }), tone: "won" }
      : { text: fill(playText.gotThereFirst, { name: rival }), tone: "lost" };
  }
  if (isBot) return { text: messageText.botFlaps, tone: "plain" };
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: messageText.flap, tone: "plain" };
};

export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");
