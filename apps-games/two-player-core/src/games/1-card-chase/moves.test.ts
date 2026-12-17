import { describe, expect, it } from "vitest";
import {
  allHome,
  applyMove,
  distinctMoves,
  legalMoves,
  pawnOnSquare,
  squareOf,
  targetOf,
  totalProgress,
} from "./index";
import { BACK, HOME, LAUNCH, pawnsOf, SWAP, step } from "./test-helpers";

describe("1 card chase: where a card takes a pawn", () => {
  it("launches a base pawn with a 1, a 2 or a Launch card, but not with a 3", () => {
    const pawns = pawnsOf([0, 0, 0], [0, 0, 0]);
    expect(targetOf(pawns, "p1", 0, step(1))).toBe(1);
    expect(targetOf(pawns, "p1", 0, step(2))).toBe(1);
    expect(targetOf(pawns, "p1", 0, LAUNCH)).toBe(1);
    expect(targetOf(pawns, "p1", 0, step(3))).toBeNull();
    expect(targetOf(pawns, "p1", 0, BACK)).toBeNull();
  });

  it("moves a ring pawn forward and refuses to overshoot the castle", () => {
    const pawns = pawnsOf([10, 40, 44], [0, 0, 0]);
    expect(targetOf(pawns, "p1", 0, step(5))).toBe(15);
    expect(targetOf(pawns, "p1", 1, step(5))).toBe(HOME);
    expect(targetOf(pawns, "p1", 1, step(6))).toBeNull();
    expect(targetOf(pawns, "p1", 2, step(1))).toBe(HOME);
    expect(targetOf(pawns, "p1", 2, step(2))).toBeNull();
    expect(targetOf(pawns, "p1", 0, LAUNCH)).toBeNull();
  });

  it("never moves a pawn that is already in the castle", () => {
    expect(targetOf(pawnsOf([45, 0, 0], [0, 0, 0]), "p1", 0, step(1))).toBeNull();
    expect(targetOf(pawnsOf([45, 0, 0], [0, 0, 0]), "p1", 0, BACK)).toBeNull();
  });

  it("blocks landing on an own pawn, except in the castle", () => {
    const pawns = pawnsOf([10, 15, 0], [0, 0, 0]);
    expect(targetOf(pawns, "p1", 0, step(5))).toBeNull();
    expect(targetOf(pawns, "p1", 0, step(6))).toBe(16);
    const launchBlocked = pawnsOf([1, 0, 0], [0, 0, 0]);
    expect(targetOf(launchBlocked, "p1", 1, LAUNCH)).toBeNull();
    const castle = pawnsOf([40, 45, 45], [0, 0, 0]);
    expect(targetOf(castle, "p1", 0, step(5))).toBe(45);
  });

  it("goes back 3, not below progress 1, and only from the ring beyond the entry", () => {
    const pawns = pawnsOf([10, 2, 1], [0, 0, 0]);
    expect(targetOf(pawns, "p1", 0, BACK)).toBe(7);
    expect(targetOf(pawns, "p1", 1, BACK)).toBeNull(); // would land on the own pawn at 1
    expect(targetOf(pawns, "p1", 2, BACK)).toBeNull(); // already on the entry square
    const free = pawnsOf([2, 0, 0], [0, 0, 0]);
    expect(targetOf(free, "p1", 0, BACK)).toBe(1);
    expect(targetOf(pawnsOf([42, 0, 0], [0, 0, 0]), "p1", 0, BACK)).toBeNull(); // lane pawns are safe
  });

  it("returns null for a pawn index that does not exist", () => {
    expect(targetOf(pawnsOf([0, 0, 0], [0, 0, 0]), "p1", 5, step(1))).toBeNull();
  });
});

describe("1 card chase: legal moves", () => {
  it("lists every pawn that can move, and folds equal base pawns in distinctMoves", () => {
    const pawns = pawnsOf([0, 0, 10], [0, 0, 0]);
    expect(legalMoves(pawns, "p1", step(1))).toEqual([
      { type: "move", pawn: 0 },
      { type: "move", pawn: 1 },
      { type: "move", pawn: 2 },
    ]);
    expect(distinctMoves(pawns, "p1", step(1))).toEqual([
      { type: "move", pawn: 0 },
      { type: "move", pawn: 2 },
    ]);
  });

  it("lists no moves when nothing can move", () => {
    expect(legalMoves(pawnsOf([0, 0, 0], [0, 0, 0]), "p1", step(5))).toEqual([]);
    expect(legalMoves(pawnsOf([0, 0, 0], [0, 0, 0]), "p1", SWAP)).toEqual([]);
  });

  it("pairs own ring pawns with rival ring pawns for a Swap", () => {
    const pawns = pawnsOf([5, 0, 41], [30, 31, 0]);
    expect(legalMoves(pawns, "p1", SWAP)).toEqual([
      { type: "swap", pawn: 0, rival: 0 },
      { type: "swap", pawn: 0, rival: 1 },
    ]);
  });
});

describe("1 card chase: playing a move", () => {
  it("bumps a rival pawn on the landing square back to its base", () => {
    // p1 progress 21 is square 20, where p2 stands at progress 1.
    const pawns = pawnsOf([16, 0, 0], [1, 0, 0]);
    const result = applyMove(pawns, "p1", step(5), { type: "move", pawn: 0 });
    expect(result).toMatchObject({ from: 16, to: 21, bumped: 0 });
    expect(result.pawns.p2).toEqual([0, 0, 0]);
    expect(result.pawns.p1).toEqual([21, 0, 0]);
    expect(pawns.p2).toEqual([1, 0, 0]);
  });

  it("bumps a rival standing on the entry square when launching", () => {
    // p2 progress 21 is square 0, p1's entry.
    const pawns = pawnsOf([0, 0, 0], [21, 0, 0]);
    const result = applyMove(pawns, "p1", LAUNCH, { type: "move", pawn: 1 });
    expect(result.bumped).toBe(0);
    expect(result.pawns.p1).toEqual([0, 1, 0]);
    expect(result.pawns.p2).toEqual([0, 0, 0]);
  });

  it("bumps with a Back 3 landing too", () => {
    // p1 at 24 (square 23) goes back to 21 (square 20) where p2 stands (p2 progress 1).
    const result = applyMove(pawnsOf([24, 0, 0], [1, 0, 0]), "p1", BACK, { type: "move", pawn: 0 });
    expect(result).toMatchObject({ from: 24, to: 21, bumped: 0 });
  });

  it("does not bump in the home lane or the castle", () => {
    const result = applyMove(pawnsOf([38, 0, 0], [21, 0, 0]), "p1", step(5), {
      type: "move",
      pawn: 0,
    });
    expect(result.to).toBe(43);
    expect(result.bumped).toBeNull();
    expect(result.pawns.p2).toEqual([21, 0, 0]);
  });

  it("swaps squares and recomputes each pawn's progress from its own entry", () => {
    // p1 progress 5 is square 4; p2 progress 30 is square 49 mod 40 = 9.
    const pawns = pawnsOf([5, 0, 0], [30, 0, 0]);
    expect([squareOf("p1", 5), squareOf("p2", 30)]).toEqual([4, 49 % 40]);
    const result = applyMove(pawns, "p1", SWAP, { type: "swap", pawn: 0, rival: 0 });
    expect(result.pawns.p1[0]).toBe(10); // square 9 from entry 0
    expect(result.pawns.p2[0]).toBe(25); // square 4 from entry 20: (4 - 20 + 40) + 1
    expect(result.from).toBe(5);
    expect(result.to).toBe(10);
    expect(result.bumped).toBeNull();
  });

  it("throws on moves the card does not allow", () => {
    const pawns = pawnsOf([0, 0, 0], [0, 0, 0]);
    expect(() => applyMove(pawns, "p1", step(5), { type: "move", pawn: 0 })).toThrow(/cannot move/);
    expect(() => applyMove(pawns, "p1", step(5), { type: "swap", pawn: 0, rival: 0 })).toThrow(
      /swap/,
    );
    expect(() =>
      applyMove(pawnsOf([5, 0, 0], [5, 0, 0]), "p1", step(1), { type: "swap", pawn: 0, rival: 0 }),
    ).toThrow(/swap/);
  });

  it("finds a pawn by ring square and totals progress", () => {
    const pawns = pawnsOf([3, 0, 45], [10, 0, 0]);
    expect(pawnOnSquare(pawns, "p1", 2)).toBe(0);
    expect(pawnOnSquare(pawns, "p1", 30)).toBeNull();
    expect(pawnOnSquare(pawns, "p2", 29)).toBe(0);
    expect(totalProgress(pawns, "p1")).toBe(48);
    expect(allHome(pawns, "p1")).toBe(false);
    expect(allHome(pawnsOf([45, 45, 45], [0, 0, 0]), "p1")).toBe(true);
  });
});
