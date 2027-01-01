import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import {
  BROKEN,
  COLS,
  CRACK_TICKS,
  FLOOR_H,
  FLOOR_W,
  type IceView,
  ROWS,
  TILE,
  WHOLE,
} from "@web-games/two-player-core/games/63-cracking-ice";
import { otherSeat, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

/** How far the floor's middle sits above the region: none, so no tile hides under the score bar. */
export const STRIP_HALF = 0;
/** The picture runs this far above the region, under the strip. */
export const STRIP_BLEED = 60;
/** Room kept under the floor for the ring pad. */
const PAD_ROOM = 112;
/** Pixels of drag that mean full tilt on the stick. */
export const STICK_RADIUS = 36;

export interface IceLayout {
  /** Pixels per floor unit. */
  readonly scale: number;
  readonly left: number;
  /** Pixel y of the floor's bottom edge. */
  readonly bottom: number;
  readonly top?: number;
}

/**
 * The floor is one piece across the device: each seat draws its own half of it (its own end at the
 * bottom) and the far half is the other seat's picture. The middle of the floor sits under the strip.
 */
export const iceLayout = (size: Size, online = false): IceLayout => {
  if (online) {
    const header = size.width >= 720 && size.height < 400 ? 0 : 40;
    const available = Math.max(1, size.height - header - (header === 0 ? 80 : 116));
    const scale = Math.min(size.width / (FLOOR_W + 8), available / (FLOOR_H + 8));
    const top = header + (available - FLOOR_H * scale) / 2;
    return { scale, top, left: (size.width - FLOOR_W * scale) / 2, bottom: top + FLOOR_H * scale };
  }
  const half = FLOOR_H / 2;
  const scale = Math.max(
    1,
    Math.min((size.width - 12) / FLOOR_W, (size.height + STRIP_HALF - PAD_ROOM + 40) / half),
  );
  return {
    scale,
    left: (size.width - FLOOR_W * scale) / 2,
    bottom: -STRIP_HALF + half * scale,
  };
};

/** A floor point in the seat's own frame as a pixel in the seat's region. */
export const toPixel = (layout: IceLayout, point: Point): Point => ({
  x: layout.left + point.x * layout.scale,
  y:
    layout.top === undefined
      ? -STRIP_HALF + (point.y - FLOOR_H / 2) * layout.scale
      : layout.top + point.y * layout.scale,
});

export type TileState = "whole" | "cracked" | "broken";

export const tileState = (value: number): TileState =>
  value === WHOLE ? "whole" : value === BROKEN ? "broken" : "cracked";

/** 0 (just stepped on) to 1 (about to break) for a cracked tile. */
export const crackProgress = (value: number): number =>
  value > 0 ? Math.min(1, Math.max(0, 1 - value / CRACK_TICKS)) : 0;

export const tileCol = (index: number): number => index % COLS;
export const tileRow = (index: number): number => Math.floor(index / COLS);

/** Rows of the floor that show in a region of this layout (a row wholly under the strip is skipped). */
export const visibleRows = (layout: IceLayout): number[] => {
  const rows: number[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    const bottomEdge = toPixel(layout, { x: 0, y: (row + 1) * TILE }).y;
    if (bottomEdge > -4) rows.push(row);
  }
  return rows;
};

/** The direction a seal faces: where it slides, else toward the middle of the floor. */
export const heading = (vx: number, vy: number, towardMiddle: 1 | -1): number =>
  Math.hypot(vx, vy) > 4 ? Math.atan2(vy, vx) : (towardMiddle * -Math.PI) / 2;

export interface Standing {
  readonly over: boolean;
  readonly mine: boolean;
  readonly rival: boolean;
}

/** Who has fallen: the round is over once somebody has, or the 60 s guard ran out. */
export const standing = (view: IceView, seat: Seat): Standing => {
  const rival = seat === "p1" ? "p2" : "p1";
  return { over: view.over, mine: view.skaters[seat].fallen, rival: view.skaters[rival].fallen };
};

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "good" | "bad";
}

export const captionFor = (
  view: IceView,
  seat: Seat,
  phase: string,
  isBot: boolean,
  mode: MatchMode = isBot ? "bot" : "friend",
): Caption => {
  const s = standing(view, seat);
  if (s.over) {
    if (s.mine && s.rival) return { text: messageText.bothFell, tone: "plain" };
    if (s.mine)
      return { text: sideText(mode, seat, messageText.youFell, messageText.fell), tone: "bad" };
    if (s.rival)
      return {
        text: sideText(mode, otherSeat(seat), messageText.youFell, messageText.fell),
        tone: "good",
      };
    return { text: messageText.drawn, tone: "plain" };
  }
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: isBot ? messageText.botSlides : messageText.keepMoving, tone: "plain" };
};
