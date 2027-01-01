import type { MatchPhase, Seat } from "@web-games/two-player-core";
import {
  type Branch,
  type Side,
  type TimberView,
  TREE_SEGMENTS,
} from "@web-games/two-player-core/games/57-timber-tap";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

/** The drawing: a 360 by 400 sky, ground at the foot, six trunk segments stacked above a stump. */
export const SCENE = { width: 360, height: 400 } as const;
export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const TRUNK = { x: 152, width: 56 } as const;
export const SEGMENT_H = 52;
export const GROUND_Y = 352;
const STUMP_H = 20;
/** The bottom of segment 0, the one at head height. */
export const BASE_Y = GROUND_Y - STUMP_H;
export const CUTTER_X = { left: 100, right: 260 } as const;

/** Top edge of segment `index` (0 is at head height, higher ones sit above it). */
export const segmentTop = (index: number): number => BASE_Y - (index + 1) * SEGMENT_H;

/** Which pad a seat-frame touch lands on: the left half or the right half of the seat region. */
export const sideAt = (x: number, width: number): Side => (x < width / 2 ? "left" : "right");

/** True when the whole tree is down. */
export const felled = (view: Pick<TimberView, "chopped" | "you">): boolean =>
  view.chopped[view.you] >= TREE_SEGMENTS;

/** The crown sits on the last segment of the tree once it is in view. */
export const showsCrown = (view: Pick<TimberView, "chopped" | "segments" | "you">): boolean =>
  view.chopped[view.you] + view.segments.length >= TREE_SEGMENTS && view.segments.length > 0;

export const branchList = (segments: readonly Branch[]): string => segments.join(",");

export interface Label {
  readonly text: string;
  readonly tone: "plain" | "won" | "lost" | "warn";
}

/** The line under the tree: what to do, a stun warning, or how the round ended. */
export const labelFor = (
  view: TimberView,
  phase: MatchPhase,
  isBot: boolean,
  rival: string = seatText.blue,
): Label => {
  if (view.winner === "draw") return { text: messageText.tie, tone: "plain" };
  if (view.winner !== null) {
    return view.winner === view.you
      ? { text: messageText.treeDown, tone: "won" }
      : { text: fill(messageText.felledFirst, { name: rival }), tone: "lost" };
  }
  if (isBot) return { text: messageText.botChops, tone: "plain" };
  if (view.stun > 0) return { text: messageText.dizzy, tone: "warn" };
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: messageText.tap, tone: "plain" };
};

export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** A seat-frame point of the trunk's foot, where chips fly from. */
export const chipSpot = (size: { width: number; height: number }): { x: number; y: number } => {
  const scale = Math.min(size.width / SCENE.width, size.height / SCENE.height);
  return {
    x: (size.width - SCENE.width * scale) / 2 + (SCENE.width / 2) * scale,
    y: (size.height - SCENE.height * scale) / 2 + BASE_Y * scale,
  };
};
