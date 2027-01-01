import type { MatchMode, Seat } from "@web-games/two-player-core";
import { LANE_HALF, type StampedeView } from "@web-games/two-player-core/games/93-stampede";
import { seatText } from "../../shell/messages/seats";
import { sideText } from "../../shell/seats";
import { text as messageText } from "./messages";

/** The virtual canvas of one lane: 360 pt wide with the runner in the middle, feet on the ground line. */
export const CANVAS = { width: 360, height: 380 } as const;
export const GROUND_Y = 262;
export const RUNNER_X = CANVAS.width / 2;
export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const _SEAT_SOFT = { p1: "#FFB3A6", p2: "#A9CFFF" } as const;
export const DESERT = {
  skyTop: "#2E8C97",
  skyLow: "#F6B98B",
  silhouette: "#EE9F63",
  sun: "#FFD39A",
  sand: "#DDA463",
  sandLine: "#A8693A",
  sandSpeck: "#C48A4D",
  boulder: "#8A7566",
  boulderLight: "#B7A394",
  critter: "#F2C879",
  critterDark: "#8A5A3C",
  hat: "#7A4B2A",
  shirt: "#C98A5E",
  trouser: "#3D3157",
} as const;

const _LANE_EDGE = LANE_HALF;
/** Distance in points from the lane's edge to where an arrow stands. */
export const ARROW_INSET = 26;

/** The arrow x on the canvas for a hazard that is not in the lane yet. */
export const arrowX = (side: "left" | "right"): number =>
  side === "left" ? ARROW_INSET : CANVAS.width - ARROW_INSET;

export const hazardX = (offset: number): number => RUNNER_X + offset;

export interface Label {
  readonly text: string;
  readonly tone: "idle" | "go" | "won" | "lost" | "draw";
}

/** The line at the bottom of the lane. */
export const labelFor = (
  view: StampedeView,
  seat: Seat,
  isBot: boolean,
  mode: MatchMode = "friend",
): Label => {
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  if (view.winner === "draw") return { text: messageText.bothHit, tone: "draw" };
  if (view.winner === seat) return { text: messageText.lastStanding, tone: "won" };
  if (view.winner === rival)
    return { text: sideText(mode, seat, messageText.youHit, messageText.hit), tone: "lost" };
  if (isBot) return { text: messageText.botRuns, tone: "idle" };
  return view.runners[seat].canJump
    ? { text: messageText.jump, tone: "go" }
    : { text: messageText.landing, tone: "idle" };
};

export const seatName = (seat: Seat): string => (seat === "p1" ? seatText.red : seatText.blue);
