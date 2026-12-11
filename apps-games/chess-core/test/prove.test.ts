import { describe, expect, it } from "vitest";
import { coordinate, moveFromCoordinate } from "../src/content/coords";
import { loadPosition, NODE_CAP, proveObjective } from "../src/content/prove";
import { PUZZLES } from "../src/content/puzzles";
import type { Objective, Puzzle } from "../src/content/types";
import { drawIn, mateIn, promoteIn, stalemateIn, winMaterialIn } from "../src/content/types";
import { verifyPuzzle } from "../src/content/verify";
import { BLACK, WHITE } from "../src/types";

const make = (fen: string, objective: Objective): Puzzle => ({
  id: "t-01",
  chapter: 1,
  index: 1,
  title: "Test",
  theme: "Test position",
  band: 1,
  fen,
  side: fen.split(" ")[1] === "w" ? WHITE : BLACK,
  objective,
  solution: [],
});

const prove = (fen: string, objective: Objective) => proveObjective(make(fen, objective));

describe("proveObjective on hand-checked positions", () => {
  it("finds the unique back-rank mate", () => {
    const proof = prove("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", mateIn(1));
    expect(proof.proven).toBe(true);
    expect(proof.forcedFirstMoves.map(coordinate)).toEqual(["a1a8"]);
    expect(proof.line.map(coordinate)).toEqual(["a1a8"]);
  });

  it("refuses a mate that needs two moves when only one is allowed", () => {
    const fen = "8/4K3/3RQ3/8/8/k7/8/8 w - - 0 1";
    expect(prove(fen, mateIn(1)).proven).toBe(false);
    const proof = prove(fen, mateIn(2));
    expect(proof.proven).toBe(true);
    expect(proof.forcedFirstMoves.map(coordinate)).toEqual(["d6b6"]);
    expect(proof.line).toHaveLength(3);
  });

  it("counts a promotion only when the new piece cannot be taken at once", () => {
    expect(prove("8/P7/8/8/8/8/8/k6K w - - 0 1", promoteIn(1)).proven).toBe(true);
    expect(prove("7r/P7/8/8/8/8/8/k6K w - - 0 1", promoteIn(1)).proven).toBe(false);
  });

  it("measures the king's race for the rule of the square", () => {
    const fen = "7k/8/8/8/P7/8/8/K7 w - - 0 1";
    expect(prove(fen, promoteIn(4)).proven).toBe(true);
    expect(prove(fen, promoteIn(3)).proven).toBe(false);
  });

  it("does not count promotion as winning material", () => {
    expect(prove("8/P7/8/8/8/8/8/k6K w - - 0 1", winMaterialIn(2, 100)).proven).toBe(false);
  });

  it("wins material only when the gain survives the recapture", () => {
    const free = prove("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1", winMaterialIn(1, 800));
    expect(free.proven).toBe(true);
    expect(free.line.map(coordinate)).toEqual(["d1d5"]);
    expect(prove("3rk3/8/8/3q4/8/8/8/3QK3 w - - 0 1", winMaterialIn(1, 800)).proven).toBe(false);
  });

  it("proves a forced stalemate", () => {
    const proof = prove("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1", stalemateIn(1));
    expect(proof.proven).toBe(true);
    expect(proof.forcedFirstMoves.map(coordinate)).toContain("g6h6");
  });

  it("proves a draw by insufficient material", () => {
    const proof = prove("8/8/8/8/8/4k3/1n6/K7 w - - 0 1", drawIn(1));
    expect(proof.proven).toBe(true);
    expect(proof.forcedFirstMoves.map(coordinate)).toContain("a1b2");
  });

  it("proves a draw by repetition against the best defence", () => {
    const puzzle = PUZZLES.find((entry) => entry.id === "c4-11") as Puzzle;
    expect(proveObjective(puzzle).proven).toBe(true);
    expect(proveObjective({ ...puzzle, objective: drawIn(3) }).proven).toBe(false);
  });

  it("stops at the node cap and reports it", () => {
    const proof = proveObjective(
      make("r3k2r/pppq1ppp/2npbn2/4p3/2B1P3/2NP1N2/PPP2PPP/R2QK2R w - - 0 1", mateIn(3)),
      500,
    );
    expect(proof.capped).toBe(true);
    expect(proof.proven).toBe(false);
    expect(NODE_CAP).toBe(5_000_000);
  });

  it("round-trips coordinates", () => {
    const position = loadPosition("8/P7/8/8/8/8/8/k6K w - - 0 1");
    const move = moveFromCoordinate(position, "a7a8q");
    expect(move && coordinate(move)).toBe("a7a8q");
    expect(moveFromCoordinate(position, "a7a8")).toBeNull();
    expect(moveFromCoordinate(position, "a7a8x")).toBeNull();
    expect(moveFromCoordinate(position, "e2e4")).toBeNull();
  });
});

describe("the 60 authored puzzles", () => {
  it.each(PUZZLES.map((puzzle) => [puzzle.id, puzzle] as const))("%s is proven", (_id, puzzle) => {
    const result = verifyPuzzle(puzzle);
    expect(result.problems).toEqual([]);
    expect(result.proof?.proven).toBe(true);
    expect(result.proof?.capped).toBe(false);
  });

  it("gives every mate puzzle a unique first move and lists alternates for the rest", () => {
    for (const puzzle of PUZZLES) {
      const forced = proveObjective(puzzle).forcedFirstMoves.map(coordinate);
      expect(forced).toContain(puzzle.solution[0]);
      if (puzzle.objective.type === "mate") {
        expect({ id: puzzle.id, forced: forced.length }).toEqual({ id: puzzle.id, forced: 1 });
        expect(puzzle.alternates ?? []).toEqual([]);
      } else {
        expect(new Set([puzzle.solution[0], ...(puzzle.alternates ?? [])])).toEqual(
          new Set(forced),
        );
      }
    }
  });

  it("never asks the side that is ahead in material to find a draw", () => {
    const winning = make("8/8/8/8/8/4k3/1n6/K7 w - - 0 1", drawIn(1));
    expect(verifyPuzzle({ ...winning, solution: ["a1b2"] }).problems).not.toContain(
      "the side that must draw is ahead in material",
    );
    const ahead = make("4k3/8/8/8/8/8/8/4K2Q w - - 0 1", drawIn(1));
    expect(verifyPuzzle(ahead).problems).toContain("the side that must draw is ahead in material");
    for (const puzzle of PUZZLES.filter((entry) => entry.objective.type === "draw")) {
      expect(verifyPuzzle(puzzle).problems).toEqual([]);
    }
  });

  it("keeps the proof lines within the horizon", () => {
    for (const puzzle of PUZZLES) {
      const proof = proveObjective(puzzle);
      expect(proof.line.length).toBeGreaterThan(0);
      expect(proof.line.length).toBeLessThanOrEqual(puzzle.objective.n * 2);
    }
  });

  it("is not solvable one move faster than the plan says, for mate and promote puzzles", () => {
    for (const puzzle of PUZZLES.filter((entry) => entry.objective.n > 1)) {
      if (puzzle.objective.type !== "mate" && puzzle.objective.type !== "promote") continue;
      const faster = { ...puzzle, objective: { ...puzzle.objective, n: puzzle.objective.n - 1 } };
      expect({ id: puzzle.id, proven: proveObjective(faster).proven }).toEqual({
        id: puzzle.id,
        proven: false,
      });
    }
  });
});
