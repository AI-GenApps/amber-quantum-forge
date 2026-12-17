import { describe, expect, it } from "vitest";
import { fresh, fromRows, makeRng, randomPosition, step } from "./helpers.testkit";
import { core, metadata } from "./index";
import { flipsFor, legalCells, place } from "./rules";

const rng = () => ({ rng: makeRng(0) });

describe("90 reversi: setup", () => {
  it("has the catalog metadata and the match config of one round", () => {
    expect(metadata).toEqual({
      id: 90,
      slug: "reversi",
      name: "Reversi",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("90-reversi");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(core.passDevice).toBeUndefined();
  });

  it("starts with two discs each on the centre diagonals and four legal squares", () => {
    const state = fresh();
    const { cells } = state.board;
    expect([cells[27], cells[36]]).toEqual(["p2", "p2"]);
    expect([cells[28], cells[35]]).toEqual(["p1", "p1"]);
    expect(state.counts).toEqual({ p1: 2, p2: 2 });
    expect(state.legal).toEqual([19, 26, 37, 44]);
    expect(core.legalActions?.(state, "p1")).toEqual([19, 26, 37, 44].map((cell) => ({ cell })));
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });

  it("lets the first seat start, whichever it is", () => {
    expect(fresh("p2").turn).toBe("p2");
    expect(core.actor(fresh("p2"))).toBe("p2");
    expect(fresh("p2").legal.length).toBe(4);
  });
});

describe("90 reversi: moves and flips", () => {
  it("flips the bracketed disc and hands the turn over", () => {
    const next = step(fresh(), 19);
    expect(next.board.cells[19]).toBe("p1");
    expect(next.board.cells[27]).toBe("p1");
    expect(next.counts).toEqual({ p1: 4, p2: 1 });
    expect(next.turn).toBe("p2");
    expect(next.last).toBe(19);
    expect(next.flipped).toEqual([27]);
    expect(next.moves).toBe(1);
    expect(next.passed).toBeNull();
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    step(state, 19);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("flips every bracketed line at once, in all eight directions", () => {
    const state = fromRows(
      [
        "........",
        "........",
        "..x.x.x.",
        "...ooo..",
        "..xo.ox.",
        "...ooo..",
        "..x.x.x.",
        "........",
      ],
      "p1",
    );
    const cell = 4 * 8 + 4;
    expect(flipsFor(state.board.cells, cell, "p1").sort((a, b) => a - b)).toEqual([
      27, 28, 29, 35, 37, 43, 44, 45,
    ]);
    const next = place(state, "p1", { cell });
    expect(next.counts.p2).toBe(0);
    expect(next.counts.p1).toBe(8 + 8 + 1);
    expect(next.flipped.length).toBe(8);
  });

  it("flips nothing along a line that no disc of the mover closes", () => {
    const state = fromRows(
      [
        "........",
        "........",
        "........",
        "...oo...",
        "........",
        "........",
        "........",
        "........",
      ],
      "p1",
    );
    expect(flipsFor(state.board.cells, 3 * 8 + 2, "p1")).toEqual([]);
    expect(flipsFor(state.board.cells, 3 * 8 + 5, "p2")).toEqual([]);
    expect(state.legal).toEqual([]);
  });

  it("does not wrap a line from the end of one row onto the next", () => {
    const state = fromRows(
      [
        "ooooooo.",
        "x.......",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
      ],
      "p1",
    );
    expect(flipsFor(state.board.cells, 7, "p1")).toEqual([]);
    expect(legalCells(state.board.cells, "p1")).toEqual([]);
  });
});

describe("90 reversi: illegal input", () => {
  it("rejects occupied, non-flipping, out-of-range and malformed squares", () => {
    const state = fresh();
    for (const cell of [27, 0, 63, -1, 64, 1.5, Number.NaN]) {
      expect(core.isLegal(state, "p1", { cell })).toBe(false);
    }
    expect(core.isLegal(state, "p1", { cell: "19" as unknown as number })).toBe(false);
    expect(core.isLegal(state, "p1", null as unknown as { cell: number })).toBe(false);
    expect(core.isLegal(state, "p1", undefined as unknown as { cell: number })).toBe(false);
    expect(core.isLegal(state, "p1", { cell: 19 })).toBe(true);
  });

  it("rejects the seat that is not to move", () => {
    expect(core.isLegal(fresh(), "p2", { cell: 20 })).toBe(false);
  });

  it("throws a clear error when apply gets an illegal square", () => {
    expect(() => core.apply(fresh(), "p1", { cell: 0 }, rng())).toThrow(/cannot play square 0/);
    expect(() => core.apply(fresh(), "p2", { cell: 20 }, rng())).toThrow(/p2 cannot play/);
  });
});

describe("90 reversi: passing and the end of the round", () => {
  const PASS_ROWS = [
    "........",
    "........",
    "........",
    ".xoo....",
    "........",
    "........",
    "........",
    "xo......",
  ];

  it("skips a seat with no move inside the move and keeps the turn with the mover", () => {
    const state = fromRows(PASS_ROWS, "p1");
    expect(state.legal).toEqual([28, 58]);
    const next = place(state, "p1", { cell: 28 });
    expect(next.counts).toEqual({ p1: 5, p2: 1 });
    expect(next.winner).toBeNull();
    expect(next.passed).toBe("p2");
    expect(next.turn).toBe("p1");
    expect(next.legal).toEqual([58]);
    expect(core.actor(next)).toBe("p1");
    expect(core.legalActions?.(next, "p2")).toEqual([]);
    const after = place(next, "p1", { cell: 58 });
    expect(after.counts).toEqual({ p1: 7, p2: 0 });
    expect(after.winner).toBe("p1");
    expect(after.passed).toBeNull();
  });

  it("is the end of the round when neither seat can move, even with empty squares left", () => {
    const blocked = fromRows(
      [
        "oxxxxxxx",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
      ],
      "p2",
    );
    expect(blocked.legal).toEqual([]);
    expect(legalCells(blocked.board.cells, "p1")).toEqual([]);
  });

  it("decides the round for the seat with more discs when the last move leaves no move", () => {
    const state = fromRows(
      [
        "oxxxxxx.",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
        "........",
      ],
      "p2",
    );
    const done = place(state, "p2", { cell: 7 });
    expect(done.winner).toBe("p2");
    expect(done.legal).toEqual([]);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
    expect(core.actor(done)).toBeNull();
    expect(core.isLegal(done, done.turn, { cell: 8 })).toBe(false);
    expect(() => place(done, done.turn, { cell: 8 })).toThrow(/cannot play/);
    expect(core.score?.(done)).toEqual({ p1: 0, p2: 8 });
  });

  it("finds a win for each seat and a draw among random games", () => {
    const winners = new Set<string>();
    let drawn = null;
    for (let seed = 1; seed <= 400 && winners.size < 3; seed += 1) {
      const state = randomPosition(seed, 200);
      const winner = core.outcome(state)?.winner ?? "none";
      winners.add(winner);
      if (winner === "draw") drawn = state;
    }
    expect([...winners].sort()).toEqual(["draw", "p1", "p2"]);
    expect(drawn?.counts.p1).toBe(drawn?.counts.p2);
  });

  it("plays random games to a decided round with consistent counts", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = randomPosition(seed, 200);
      expect(core.outcome(state)).not.toBeNull();
      const discs = state.board.cells.filter((c) => c !== null).length;
      expect(state.counts.p1 + state.counts.p2).toBe(discs);
      expect(state.moves).toBe(discs - 4);
      const outcome = core.outcome(state);
      const diff = state.counts.p1 - state.counts.p2;
      expect(outcome?.winner).toBe(diff === 0 ? "draw" : diff > 0 ? "p1" : "p2");
    }
  });
});

describe("90 reversi: view and determinism", () => {
  it("gives both seats the same full view plus who they are", () => {
    const state = step(fresh(), 19);
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.you).toBe("p1");
    expect(b.you).toBe("p2");
    expect({ ...a, you: "p2" }).toEqual(b);
  });

  it("replays to the same position from the same seed and inputs", () => {
    const a = randomPosition(7, 40);
    const b = randomPosition(7, 40);
    expect(b).toEqual(a);
    expect(randomPosition(8, 40)).not.toEqual(a);
  });
});
