import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  HIT_DROP_TICKS,
  HOLES,
  type Mole,
  type MoleKind,
} from "@web-games/two-player-core/games/43-mole-pop";

/** Height of the score header above the field. */
export const HEAD = 46;
const FOOT = 6;
const COLS = 3;
/** Steps a mole takes to come up and to go back down. */
export const RISE_TICKS = 8;
export const FALL_TICKS = 8;
/** Steps the dust puff of a new mole lasts. */
export const PUFF_TICKS = 14;

export interface FieldLayout {
  readonly width: number;
  readonly height: number;
  /** Side of one hole cell: the whole cell is the tap target, never under 56. */
  readonly cell: number;
  readonly left: number;
  readonly top: number;
}

/** The 3 by 3 grid of holes, centred under the header, as large as the half allows. */
export const fieldLayout = ({ width, height }: Size): FieldLayout => {
  const cell = Math.max(56, Math.min(width / COLS, (height - HEAD - FOOT) / COLS));
  return { width, height, cell, left: (width - cell * COLS) / 2, top: HEAD };
};

/** Centre of a hole, in the seat's own frame. Holes run left to right, then top to bottom. */
export const holeCentre = (layout: FieldLayout, hole: number): Point => ({
  x: layout.left + (hole % COLS) * layout.cell + layout.cell / 2,
  y: layout.top + Math.floor(hole / COLS) * layout.cell + layout.cell / 2,
});

/** The hole under a point of the seat's frame, or null outside the field. */
export const holeAt = (layout: FieldLayout, point: Point): number | null => {
  const col = Math.floor((point.x - layout.left) / layout.cell);
  const row = Math.floor((point.y - layout.top) / layout.cell);
  if (col < 0 || col >= COLS || row < 0 || row >= HOLES / COLS) return null;
  return row * COLS + col;
};

const ease = (t: number): number => 1 - (1 - t) * (1 - t);

export interface MolePose {
  /** 0 hidden, 1 fully up. */
  readonly rise: number;
  readonly hit: boolean;
  /** Steps since the mole was born. */
  readonly age: number;
}

export const molePose = (mole: Mole, tick: number): MolePose => {
  const age = Math.max(0, tick - mole.bornAt);
  if (mole.hitAt !== null) {
    const since = Math.max(0, tick - mole.hitAt);
    return { rise: Math.max(0, 1 - since / HIT_DROP_TICKS), hit: true, age };
  }
  const up = Math.min(1, age / RISE_TICKS);
  const down = Math.min(1, (mole.life - age) / FALL_TICKS);
  return { rise: ease(Math.max(0, Math.min(up, down))), hit: false, age };
};

/** Colour of a band: the seat's own for "mine", the other seat's for "rival". */
export const bandColour = (seat: Seat, kind: MoleKind): string => {
  const own = seat === "p1" ? "var(--duo-red, #ff6b57)" : "var(--duo-blue, #4f9dff)";
  const other = seat === "p1" ? "var(--duo-blue, #4f9dff)" : "var(--duo-red, #ff6b57)";
  return kind === "mine" ? own : other;
};
