import { otherSeat, type Seat } from "../../match/seats";
import {
  canStep,
  cellAt,
  cellX,
  cellY,
  DIRS,
  goalRow,
  type Masks,
  masksOf,
  routeLength,
  withWall,
} from "./geometry";
import { ANCHORS, type Orient, UNREACHABLE, type WallAction, type WallDashState } from "./types";

/**
 * Cells the pawn of `seat` can move to: a free neighbour; with the rival on that neighbour, the cell
 * straight behind it when free of walls, else the two cells beside the rival when no wall is between.
 */
export const pawnMoves = (state: WallDashState, seat: Seat): number[] => {
  const m = masksOf(state.walls);
  const me = state.pawns[seat];
  const rival = state.pawns[otherSeat(seat)];
  const x = cellX(me);
  const y = cellY(me);
  const out: number[] = [];
  for (const [dx, dy] of DIRS) {
    if (!canStep(m, x, y, dx, dy)) continue;
    const near = cellAt(x + dx, y + dy);
    if (near !== rival) {
      out.push(near);
      continue;
    }
    const nx = x + dx;
    const ny = y + dy;
    if (canStep(m, nx, ny, dx, dy)) {
      out.push(cellAt(nx + dx, ny + dy));
      continue;
    }
    for (const [sx, sy] of [
      [dy, dx],
      [-dy, -dx],
    ] as const) {
      if (canStep(m, nx, ny, sx, sy)) out.push(cellAt(nx + sx, ny + sy));
    }
  }
  return out;
};

const isAnchor = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n < ANCHORS;

/** A wall of this kind fits the board: on a corner, not overlapping a wall, not crossing one. */
export const wallFits = (m: Masks, orient: Orient, row: number, col: number): boolean => {
  if (!isAnchor(row) || !isAnchor(col)) return false;
  const at = row * ANCHORS + col;
  if (orient === "flat") {
    return !(
      m.upright[at] ||
      m.flat[at] ||
      (col > 0 && m.flat[at - 1]) ||
      (col < ANCHORS - 1 && m.flat[at + 1])
    );
  }
  return !(
    m.flat[at] ||
    m.upright[at] ||
    (row > 0 && m.upright[at - ANCHORS]) ||
    (row < ANCHORS - 1 && m.upright[at + ANCHORS])
  );
};

/** Both pawns still have a route to their goal rows with this wall added. */
export const keepsPathsOpen = (state: WallDashState, wall: WallAction): boolean => {
  const next = withWall(masksOf(state.walls), wall.orient, wall.row, wall.col);
  return (
    routeLength(next, state.pawns.p1, goalRow("p1")) < UNREACHABLE &&
    routeLength(next, state.pawns.p2, goalRow("p2")) < UNREACHABLE
  );
};

export const canPlaceWall = (state: WallDashState, seat: Seat, wall: WallAction): boolean =>
  state.wallsLeft[seat] > 0 &&
  (wall.orient === "flat" || wall.orient === "upright") &&
  wallFits(masksOf(state.walls), wall.orient, wall.row, wall.col) &&
  keepsPathsOpen(state, wall);

/** Every anchor and orientation that is free of other walls (before the fair-path check). */
export const fittingWalls = (state: WallDashState): WallAction[] => {
  const m = masksOf(state.walls);
  const out: WallAction[] = [];
  for (const orient of ["flat", "upright"] as const) {
    for (let row = 0; row < ANCHORS; row += 1) {
      for (let col = 0; col < ANCHORS; col += 1) {
        if (wallFits(m, orient, row, col)) out.push({ kind: "wall", orient, row, col });
      }
    }
  }
  return out;
};

/** Every legal wall placement for `seat`: it has a wall, the spot is free and both routes stay open. */
export const legalWalls = (state: WallDashState, seat: Seat): WallAction[] =>
  state.wallsLeft[seat] > 0 ? fittingWalls(state).filter((w) => keepsPathsOpen(state, w)) : [];
