import type { Seat } from "@web-games/two-player-core";
import {
  LANE_W,
  METRES_PER_UNIT,
  type RowView,
} from "@web-games/two-player-core/games/54-fish-dash";
import { text as gameText } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_DARK = { p1: "#B8402F", p2: "#2A63B5" } as const;

/** The lane as drawn: units visible ahead of the fish and behind it, and where the fish sits. */
const AHEAD = 80;
const BEHIND = 60;
export const LANE_H = AHEAD + BEHIND;
export const FISH_Y = AHEAD;
/** Rows are 8 thick; a row further than this behind the fish is forgotten. */
export const ROW_HALF = 4;
/** A gap under this many units behind the fish is shown as danger. */
export const DANGER_GAP = 20;

export interface Frame {
  /** Pixels per lane unit. */
  scale: number;
  /** The SVG view box in lane units, the lane centred in the region. */
  viewBox: string;
  vw: number;
  vh: number;
}

/** Fits the lane (100 wide, 140 tall) into one seat's region, upright, with water around it. */
export const frameFor = (size: { width: number; height: number }): Frame => {
  const scale = Math.max(0.5, Math.min(size.width / (LANE_W + 8), size.height / LANE_H));
  const vw = size.width / scale;
  const vh = size.height / scale;
  return {
    scale,
    vw,
    vh,
    viewBox: `${-(vw - LANE_W) / 2} ${-(vh - LANE_H) / 2} ${vw} ${vh}`,
  };
};

/** Narrowest box that still holds one word of the prompt. */
const MIN_MARGIN = 52;

/** Pixels of open water on each side of the lane, never less than the prompt needs. */
export const marginOf = (frame: Frame, width: number): number =>
  Math.max(MIN_MARGIN, Math.floor((width - LANE_W * frame.scale) / 2));

/** A pointer x in the seat's own pixel frame as a lane x, 0 to 100. */
export const laneXAt = (frame: Frame, px: number, width: number): number =>
  Math.min(LANE_W, Math.max(0, (px - width / 2) / frame.scale + LANE_W / 2));

/** The lane x as a pixel x in the seat frame. */
export const pixelXAt = (frame: Frame, laneX: number, width: number): number =>
  (laneX - LANE_W / 2) * frame.scale + width / 2;

/** Metres with one decimal: 123 lane units is "12.3 m". From 100 m the decimal goes, to fit the side pill. */
export const metres = (units: number): string => {
  const m = units * METRES_PER_UNIT;
  return `${m.toFixed(m < 99.95 ? 1 : 0)} m`;
};

export const seatName = (seat: Seat): string => (seat === "p1" ? gameText.coral : gameText.blue);

/** A coral row remembered with its place on the lane, so it can scroll off behind the fish. */
export interface Remembered {
  id: number;
  /** Lane distance of the row's centre. */
  y: number;
  blocks: RowView["blocks"];
}

export interface RowMemory {
  rows: Map<number, Remembered>;
  lastDistance: number;
}

export const newMemory = (): RowMemory => ({ rows: new Map(), lastDistance: 0 });

/**
 * Adds the rows the view lists and forgets those far behind the fish. A row's lane distance is its
 * distance ahead plus the distance swum, so remembered rows keep scrolling after the view drops them.
 * Idempotent for one view, so calling it while rendering is safe.
 */
export const remember = (
  memory: RowMemory,
  view: { distance: number; rows: readonly RowView[] },
): Remembered[] => {
  if (view.distance < memory.lastDistance) memory.rows.clear();
  memory.lastDistance = view.distance;
  for (const row of view.rows) {
    memory.rows.set(row.id, { id: row.id, y: row.ahead + view.distance, blocks: row.blocks });
  }
  const kept: Remembered[] = [];
  for (const [id, row] of memory.rows) {
    if (row.y - view.distance < -(BEHIND + ROW_HALF)) memory.rows.delete(id);
    else kept.push(row);
  }
  return kept;
};

export interface Words {
  text: string;
  tone: "info" | "good" | "warn";
}

/** The line shown beside the lane. */
export const wordsFor = (
  isBot: boolean,
  phase: string,
  alive: boolean,
  stunned: boolean,
  touched: boolean,
): Words => {
  if (isBot) return { text: gameText.botSwims, tone: "info" };
  if (phase === "countdown") return { text: gameText.getReady, tone: "info" };
  if (!alive) return { text: gameText.caughtBang, tone: "warn" };
  if (stunned) return { text: gameText.ouch, tone: "warn" };
  return { text: touched ? gameText.swim : gameText.drag, tone: "info" };
};
