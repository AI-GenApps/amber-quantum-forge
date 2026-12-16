import { describe, expect, it } from "vitest";
import { cellAt, masksOf, routeLength, routePath } from "./geometry";
import { cell, custom, fresh, wall, wallList } from "./helpers.testkit";
import { canPlaceWall, fittingWalls, legalWalls, pawnMoves, wallFits } from "./moves";
import { UNREACHABLE } from "./types";

const sorted = (cells: readonly number[]): number[] => [...cells].sort((a, b) => a - b);
const sameCells = (actual: readonly number[], expected: readonly number[]): void =>
  expect(sorted(actual)).toEqual(sorted(expected));

describe("6 wall dash: pawn moves", () => {
  it("steps up, left and right from the start (seat 1 is at the bottom middle)", () => {
    sameCells(pawnMoves(fresh(), "p1"), [cell(2, 6), cell(3, 5), cell(4, 6)]);
    sameCells(pawnMoves(fresh(), "p2"), [cell(2, 0), cell(3, 1), cell(4, 0)]);
  });

  it("has two moves in a corner", () => {
    const state = custom({ pawns: { p1: cell(0, 0), p2: cell(6, 6) } });
    sameCells(pawnMoves(state, "p1"), [cell(0, 1), cell(1, 0)]);
  });

  it("is blocked by a flat wall over either of its two cells", () => {
    for (const col of [2, 3]) {
      const state = custom({ walls: wallList([["flat", 5, col]]) });
      expect(pawnMoves(state, "p1")).not.toContain(cell(3, 5));
      expect(pawnMoves(state, "p1")).toContain(cell(2, 6));
    }
    const clear = custom({ walls: wallList([["flat", 5, 4]]) });
    expect(pawnMoves(clear, "p1")).toContain(cell(3, 5));
  });

  it("is blocked by an upright wall over either of its two cells", () => {
    for (const row of [4, 5]) {
      const state = custom({
        pawns: { p1: cell(3, 5), p2: cell(0, 0) },
        walls: wallList([["upright", row, 3]]),
      });
      expect(pawnMoves(state, "p1")).not.toContain(cell(4, 5));
      expect(pawnMoves(state, "p1")).toContain(cell(2, 5));
    }
    const left = custom({ walls: wallList([["upright", 5, 2]]) });
    expect(pawnMoves(left, "p1")).not.toContain(cell(2, 6));
  });

  it("jumps straight over the rival when the cell behind is free", () => {
    const state = custom({ pawns: { p1: cell(3, 4), p2: cell(3, 3) } });
    const moves = pawnMoves(state, "p1");
    expect(moves).toContain(cell(3, 2));
    expect(moves).not.toContain(cell(3, 3));
    expect(pawnMoves(state, "p2")).toContain(cell(3, 5));
  });

  it("steps diagonally around the rival when a wall is behind it", () => {
    const state = custom({
      pawns: { p1: cell(3, 4), p2: cell(3, 3) },
      walls: wallList([["flat", 2, 3]]),
    });
    const moves = pawnMoves(state, "p1");
    expect(moves).not.toContain(cell(3, 2));
    expect(moves).toContain(cell(2, 3));
    expect(moves).toContain(cell(4, 3));
  });

  it("steps diagonally around the rival when the board edge is behind it", () => {
    const state = custom({ pawns: { p1: cell(3, 1), p2: cell(3, 0) } });
    const moves = pawnMoves(state, "p1");
    expect(moves).toContain(cell(2, 0));
    expect(moves).toContain(cell(4, 0));
    expect(moves).not.toContain(cell(3, 0));
  });

  it("loses a diagonal when a wall stands beside the rival", () => {
    const state = custom({
      pawns: { p1: cell(3, 4), p2: cell(3, 3) },
      walls: wallList([
        ["flat", 2, 3],
        ["upright", 2, 3],
      ]),
    });
    // flat(2,3) is behind the rival; upright(2,3) closes the gap between (3,3) and (4,3).
    const moves = pawnMoves(state, "p1");
    expect(moves).toContain(cell(2, 3));
    expect(moves).not.toContain(cell(4, 3));
  });
});

describe("6 wall dash: wall placement", () => {
  it("lists 72 walls on the empty board (36 anchors, two directions)", () => {
    expect(fittingWalls(fresh())).toHaveLength(72);
    expect(legalWalls(fresh(), "p1")).toHaveLength(72);
  });

  it("refuses walls that overlap, share half a wall, or cross", () => {
    const masks = masksOf(wallList([["flat", 2, 2]]));
    expect(wallFits(masks, "flat", 2, 2)).toBe(false);
    expect(wallFits(masks, "flat", 2, 1)).toBe(false);
    expect(wallFits(masks, "flat", 2, 3)).toBe(false);
    expect(wallFits(masks, "upright", 2, 2)).toBe(false);
    expect(wallFits(masks, "flat", 2, 4)).toBe(true);
    expect(wallFits(masks, "flat", 3, 2)).toBe(true);
    expect(wallFits(masks, "upright", 2, 3)).toBe(true);
    const up = masksOf(wallList([["upright", 2, 2]]));
    expect(wallFits(up, "upright", 1, 2)).toBe(false);
    expect(wallFits(up, "upright", 3, 2)).toBe(false);
    expect(wallFits(up, "upright", 2, 2)).toBe(false);
    expect(wallFits(up, "flat", 2, 2)).toBe(false);
    expect(wallFits(up, "upright", 4, 2)).toBe(true);
  });

  it("refuses walls off the board and walls with odd coordinates", () => {
    const masks = masksOf([]);
    for (const [row, col] of [
      [-1, 0],
      [0, -1],
      [6, 0],
      [0, 6],
      [1.5, 2],
      [Number.NaN, 0],
    ] as const) {
      expect(wallFits(masks, "flat", row, col)).toBe(false);
      expect(wallFits(masks, "upright", row, col)).toBe(false);
    }
    expect(wallFits(masks, "flat", 5, 5)).toBe(true);
    expect(wallFits(masks, "upright", 0, 0)).toBe(true);
  });

  it("refuses a wall that leaves a pawn with no route (the fair-path rule)", () => {
    // Three flat walls under the top row leave only column 6; an upright wall there seals seat 2 in.
    const base = [
      ["flat", 0, 0],
      ["flat", 0, 2],
      ["flat", 0, 4],
    ] as const;
    const state = custom({ walls: wallList(base) });
    expect(canPlaceWall(state, "p1", wall("upright", 0, 5))).toBe(false);
    expect(
      legalWalls(state, "p1").some((w) => w.orient === "upright" && w.row === 0 && w.col === 5),
    ).toBe(false);
    const open = custom({ walls: wallList(base.slice(0, 2)) });
    expect(canPlaceWall(open, "p1", wall("upright", 0, 5))).toBe(true);
  });

  it("refuses a wall when the seat has none left", () => {
    const state = custom({ wallsLeft: { p1: 0, p2: 7 } });
    expect(legalWalls(state, "p1")).toEqual([]);
    expect(canPlaceWall(state, "p1", wall("flat", 2, 2))).toBe(false);
    expect(canPlaceWall(state, "p2", wall("flat", 2, 2))).toBe(true);
  });
});

describe("6 wall dash: routes", () => {
  it("measures the shortest route to the goal row", () => {
    const masks = masksOf([]);
    expect(routeLength(masks, cellAt(3, 6), 0)).toBe(6);
    expect(routeLength(masks, cellAt(3, 0), 0)).toBe(0);
    const walled = masksOf(wallList([["flat", 5, 3]]));
    expect(routeLength(walled, cellAt(3, 6), 0)).toBe(7);
  });

  it("returns a path from start to goal, or null and UNREACHABLE when sealed in", () => {
    const masks = masksOf([]);
    const path = routePath(masks, cellAt(3, 6), 0);
    expect(path).toHaveLength(7);
    expect(path?.[0]).toBe(cellAt(3, 6));
    expect(Math.floor((path?.at(-1) ?? 99) / 7)).toBe(0);
    const sealed = masksOf(
      wallList([
        ["flat", 0, 0],
        ["flat", 0, 2],
        ["flat", 0, 4],
        ["upright", 0, 5],
      ]),
    );
    expect(routePath(sealed, cellAt(3, 0), 6)).toBeNull();
    expect(routeLength(sealed, cellAt(3, 0), 6)).toBe(UNREACHABLE);
  });
});
