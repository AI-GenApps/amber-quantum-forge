import type { Seat, Size } from "@web-games/two-player-core";
import {
  BOARD_H,
  BOARD_W,
  COLOURS,
  type Point,
  type SplatView,
} from "@web-games/two-player-core/games/76-splat-race";

/** Steps a fresh splash keeps its wet shine (0.4 s). */
const FRESH_STEPS = 24;
/** The share bars and the solid countdown show for the last 5 s (300 steps). */
export const FINAL_STEPS = 300;

export interface Frame {
  /** Pixels per board cell. */
  readonly cell: number;
  /** Rows of the board this seat can see, counted from its own end; a little over half the board. */
  readonly rows: number;
  /** The first visible row in the seat's frame. */
  readonly top: number;
  readonly viewBox: string;
}

/**
 * Each seat shows its own end of the board, upright: at least the 21 rows of its half, and the
 * rows the region has room for beyond that, so a roller crossing the middle stays in sight.
 */
export const frameFor = ({ width, height }: Size, online = false): Frame => {
  if (online) {
    const cell = Math.min(width / (BOARD_W + 4), height / (BOARD_H + 8));
    return { cell, rows: BOARD_H, top: 0, viewBox: `-2 -4 ${BOARD_W + 4} ${BOARD_H + 8}` };
  }
  const cell = Math.min(width / BOARD_W, height / (BOARD_H / 2));
  const rows = Math.min(BOARD_H, height / cell);
  const wide = width / cell;
  const left = (BOARD_W - wide) / 2;
  const top = BOARD_H - rows;
  return { cell, rows, top, viewBox: `${left} ${top} ${wide} ${rows}` };
};

/** A board point in a seat's own frame: seat 2 sees the board turned half a turn. */
export const toSeatFrame = (seat: Seat, at: Point): Point =>
  seat === "p1" ? at : { x: BOARD_W - at.x, y: BOARD_H - at.y };

export interface PaintPaths {
  readonly p1: string;
  readonly p2: string;
  readonly p1Fresh: string;
  readonly p2Fresh: string;
}

type Kind = "p1" | "p2" | "p1Fresh" | "p2Fresh";

/**
 * The painted cells of the rows a seat can see, as four paths (a colour each for settled and fresh
 * paint). Runs of equal cells along a row become one rectangle.
 */
export const paintPaths = (
  view: SplatView,
  seat: Seat,
  frame: Frame,
  shine: boolean,
): PaintPaths => {
  const out: Record<Kind, string> = { p1: "", p2: "", p1Fresh: "", p2Fresh: "" };
  const first = Math.max(0, Math.floor(frame.top));
  const kindAt = (index: number): Kind | null => {
    const owner = view.board[index] ?? 0;
    if (owner === 0) return null;
    const base = owner === COLOURS.p1 ? "p1" : "p2";
    const stamp = view.stamp[index] ?? 0;
    return shine && stamp > 0 && view.tick - stamp <= FRESH_STEPS ? (`${base}Fresh` as Kind) : base;
  };
  for (let v = first; v < BOARD_H; v += 1) {
    const row = seat === "p1" ? v : BOARD_H - 1 - v;
    let start = -1;
    let run: Kind | null = null;
    const flush = (end: number): void => {
      if (run !== null && start >= 0) out[run] += `M${start} ${v}h${end - start}v1h${start - end}z`;
    };
    for (let u = 0; u <= BOARD_W; u += 1) {
      const column = seat === "p1" ? u : BOARD_W - 1 - u;
      const kind = u === BOARD_W ? null : kindAt(row * BOARD_W + column);
      if (kind === run) continue;
      flush(u);
      run = kind;
      start = kind === null ? -1 : u;
    }
  }
  return out;
};

/** Whole-number percentage of the board. */
export const percent = (share: number): number => Math.round(share * 100);

/** Seconds on the big countdown number. */
export const secondsOf = (remaining: number): number => Math.max(0, Math.ceil(remaining / 60));
