import type { Point, Seat, Size } from "@web-games/two-player-core";
import type { Orient, WallPlacement } from "@web-games/two-player-core/games/6-wall-dash";

/** Seven by seven cells; walls sit on the six by six corners between them. */
export const SIZE = 7;
export const ANCHORS = SIZE - 1;

const EDGE = 14;
const SIDE = 12;
const STATUS = 32;
const GAP = 5;
const TRAY = 48;
/** How far above the finger the ghost wall floats, so the finger never hides it. */
export const LIFT = 30;
/** How far outside the board a finger may wander before the placement is cancelled. */
const SLACK = 14;

/** Where everything sits inside one seat region, in pixels of the seat's own upright frame. */
export interface WallLayout {
  readonly width: number;
  readonly height: number;
  /** Side of one cell. */
  readonly cell: number;
  /** Width of the gap between two cells, where a wall lies. */
  readonly gap: number;
  readonly pitch: number;
  /** Side of the whole board. */
  readonly board: number;
  readonly left: number;
  readonly statusTop: number;
  readonly boardTop: number;
  readonly trayTop: number;
  readonly trayLeft: number;
  readonly trayWidth: number;
}

export const wallLayout = ({ width, height }: Size, online = false): WallLayout => {
  const dock = online && width >= height + 320;
  const tray = dock ? 0 : TRAY;
  const room = Math.min(width - SIDE * 2, height - EDGE - STATUS - tray - GAP * 2);
  // Seven cells and six gaps, a gap being one fifth of a cell: 8.2 cells across.
  const cell = Math.max(10, Math.floor(room / 8.2));
  const gap = Math.max(4, Math.floor(cell * 0.2));
  const pitch = cell + gap;
  const board = SIZE * cell + ANCHORS * gap;
  const content = STATUS + GAP + board + GAP + tray;
  const top = Math.max(0, (height - EDGE - content) / 2);
  const boardTop = top + STATUS + GAP;
  return {
    width,
    height,
    cell,
    gap,
    pitch,
    board,
    left: (width - board) / 2,
    statusTop: top,
    boardTop,
    trayTop: dock ? (height - TRAY) / 2 : boardTop + board + GAP,
    trayLeft: dock ? (width + board) / 2 + SIDE : SIDE,
    trayWidth: dock ? (width - board) / 2 - SIDE * 2 : width - SIDE * 2,
  };
};

export interface XY {
  readonly x: number;
  readonly y: number;
}

/** The core frame is the same for both seats; seat 2's copy is drawn half a turn about the centre. */
export const flipCell = (seat: Seat, at: XY): XY =>
  seat === "p1" ? at : { x: SIZE - 1 - at.x, y: SIZE - 1 - at.y };

export interface Anchor {
  readonly row: number;
  readonly col: number;
}

export const flipAnchor = (seat: Seat, at: Anchor): Anchor =>
  seat === "p1" ? at : { row: ANCHORS - 1 - at.row, col: ANCHORS - 1 - at.col };

/** The shown cell of a core cell index, as a seat sees it. */
export const shownCell = (seat: Seat, cell: number): XY =>
  flipCell(seat, { x: cell % SIZE, y: Math.floor(cell / SIZE) });

/** The core cell index under a shown cell. */
const _coreCell = (seat: Seat, shown: XY): number => {
  const at = flipCell(seat, shown);
  return at.y * SIZE + at.x;
};

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const cellBox = (l: WallLayout, shown: XY): Box => ({
  x: l.left + shown.x * l.pitch,
  y: l.boardTop + shown.y * l.pitch,
  w: l.cell,
  h: l.cell,
});

/** Extra thickness the drawn bar gets, so a wall reads clearly across a narrow gap. */
const BULK = 3;

/** The bar a wall covers, for a shown anchor. A wall is two cells long and a little thicker than the gap. */
export const wallBox = (l: WallLayout, orient: Orient, at: Anchor): Box =>
  orient === "flat"
    ? {
        x: l.left + at.col * l.pitch,
        y: l.boardTop + at.row * l.pitch + l.cell - BULK / 2,
        w: 2 * l.cell + l.gap,
        h: l.gap + BULK,
      }
    : {
        x: l.left + at.col * l.pitch + l.cell - BULK / 2,
        y: l.boardTop + at.row * l.pitch,
        w: l.gap + BULK,
        h: 2 * l.cell + l.gap,
      };

export const centreOf = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

/** True when a finger is on the board, or close enough that the wall is still being aimed. */
export const nearBoard = (l: WallLayout, p: Point): boolean =>
  p.x >= l.left - SLACK &&
  p.x <= l.left + l.board + SLACK &&
  p.y >= l.boardTop - SLACK &&
  p.y <= l.boardTop + l.board + SLACK;

const nearest = (offset: number, l: WallLayout): number =>
  Math.min(ANCHORS - 1, Math.max(0, Math.round((offset + l.gap / 2) / l.pitch) - 1));

/** The shown anchor the ghost wall snaps to for a finger: the one nearest to the point above it. */
export const anchorAt = (l: WallLayout, finger: Point): Anchor => ({
  row: nearest(finger.y - LIFT - l.boardTop, l),
  col: nearest(finger.x - l.left, l),
});

/** Whether a wall clashes with one already placed: the same spot, overlapping, or crossing. */
export const wallClashes = (
  walls: readonly WallPlacement[],
  orient: Orient,
  row: number,
  col: number,
): boolean =>
  walls.some((w) => {
    if (w.row === row && w.col === col) return true;
    return orient === "flat"
      ? w.orient === "flat" && w.row === row && Math.abs(w.col - col) === 1
      : w.orient === "upright" && w.col === col && Math.abs(w.row - row) === 1;
  });
