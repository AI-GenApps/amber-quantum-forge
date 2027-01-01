import type { MatchMode, Point, Seat as SideSeat, Size } from "@web-games/two-player-core";
import {
  FLIPPER_PIVOT_X,
  FLIPPER_PIVOT_Y,
  type FlipperView,
  type FlipSide,
  type PinballView,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/106-pinball-duel";
import { sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;

/** Half the centre strip, as a share of the region width, when two thumbs can flip one side each. */
const STRIP_NARROW = 0.06;
/** The widened strip for a device that reports fewer than 4 touch points: one thumb flips both. */
const STRIP_WIDE = 0.22;
/** Touch points the two-thumbs-per-seat scheme needs on the device. */
const MULTI_TOUCH = 4;

export interface TableFrame {
  /** Pixels per table unit. */
  readonly scale: number;
  /** Visible area in table units; the 100 by 190 table sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

/** One seat's picture of the whole table, upright, with backdrop running past the side walls. */
export const frameFor = ({ width, height }: Size): TableFrame => {
  const scale = Math.max(0.5, Math.min(width / TABLE_WIDTH, height / TABLE_HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - TABLE_WIDTH) / 2;
  const top = -(high - TABLE_HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A table point as pixels in the seat's region. */
export const toPixel = (frame: TableFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The share of the region width that is the centre strip, by how many touch points the device has. */
export const stripShare = (touchPoints: number): number =>
  touchPoints >= MULTI_TOUCH ? STRIP_NARROW : STRIP_WIDE;

export type Zone = FlipSide | "both";

/** Which flipper a touch at `x` raises: the left half, the right half, or the strip between. */
export const zoneAt = (x: number, width: number, strip: number): Zone => {
  const half = width * strip;
  if (Math.abs(x - width / 2) <= half) return "both";
  return x < width / 2 ? "left" : "right";
};

/** Posts are listed in seat 1's frame; seat 2 sees posts 1 and 2 swapped by the half turn. */
export const litFor = (view: PinballView): readonly (number | null)[] => {
  if (view.you === "p1") return view.lit;
  const [centre = null, a = null, b = null] = view.lit;
  return [centre, b, a];
};

/** The post's ring light, 1 just hit down to 0 dark; `age` is the steps since the hit or null. */
export const glowOf = (age: number | null, lightTicks: number): number =>
  age === null ? 0 : Math.max(0, 1 - age / lightTicks);

/** The path of the playfield: the curved side walls pinching in toward each pair of flippers. */
export const fieldPath = (): string => {
  const left = FLIPPER_PIVOT_X.toFixed(2);
  const right = (TABLE_WIDTH - FLIPPER_PIVOT_X).toFixed(2);
  const low = FLIPPER_PIVOT_Y;
  const high = TABLE_HEIGHT - FLIPPER_PIVOT_Y;
  return [
    `M${left} ${high}L10 ${TABLE_HEIGHT - 163}L0 ${TABLE_HEIGHT - 150}`,
    `L0 150L10 163L${left} ${low}`,
    `L${right} ${low}L${TABLE_WIDTH - 10} 163L${TABLE_WIDTH} 150`,
    `L${TABLE_WIDTH} ${TABLE_HEIGHT - 150}L${TABLE_WIDTH - 10} ${TABLE_HEIGHT - 163}L${right} ${high}Z`,
  ].join("");
};

/** A tapered flipper as a polygon: wide at the pivot, narrow at the tip. */
export const flipperPath = (flipper: FlipperView, halfBase: number, halfTip: number): string => {
  const dx = flipper.tip.x - flipper.pivot.x;
  const dy = flipper.tip.y - flipper.pivot.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const point = (at: Point, half: number, sign: number): string =>
    `${(at.x + nx * half * sign).toFixed(2)} ${(at.y + ny * half * sign).toFixed(2)}`;
  return `M${point(flipper.pivot, halfBase, 1)}L${point(flipper.tip, halfTip, 1)}L${point(flipper.tip, halfTip, -1)}L${point(flipper.pivot, halfBase, -1)}Z`;
};

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line under the table for this seat. */
export const captionFor = (
  view: PinballView,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
  me: SideSeat = "p1",
): Caption => {
  const other: SideSeat = me === "p1" ? "p2" : "p1";
  if (view.ended) {
    return view.points.own > view.points.rival
      ? { text: sideText(mode, me, messageText.youTable, messageText.winsTable), tone: "go" }
      : view.points.own < view.points.rival
        ? { text: sideText(mode, other, messageText.youTable, messageText.winsTable), tone: "warn" }
        : { text: playText.levelBell, tone: "plain" };
  }
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  if (isBot) return { text: messageText.botFlips, tone: "plain" };
  if (view.waiting) return { text: messageText.coming, tone: "plain" };
  return { text: messageText.tap, tone: "plain" };
};
