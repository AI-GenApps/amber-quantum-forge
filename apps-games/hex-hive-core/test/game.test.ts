import { IllegalMoveError, rngFrom } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  CELL_COUNT,
  cellIndex,
  isOver,
  legalMoves,
  MAX_TIER,
  makeState,
  newGame,
  START_TILES,
  scoreOf,
  tierName,
  tierValue,
  WIN_TIER,
} from "../src/index";
import { at, board, onePairBoard, playRandom, stuckBoard } from "./helpers";

const filled = (cells: readonly number[]) => cells.filter((t) => t !== 0).length;

describe("newGame", () => {
  it("starts with three tiles of tier 1 or 2 on distinct cells and nothing scored", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const state = newGame(seed);
      expect(state.cells).toHaveLength(CELL_COUNT);
      expect(filled(state.cells)).toBe(START_TILES);
      expect(state.cells.every((t) => t >= 0 && t <= 2)).toBe(true);
      expect(state).toMatchObject({ score: 0, moves: 0, won: false });
      expect(state.best).toBe(Math.max(...state.cells));
      expect(isOver(state)).toBe(false);
      expect(legalMoves(state).length).toBeGreaterThan(0);
    }
  });

  it("is a pure function of the seed", () => {
    expect(newGame(7)).toEqual(newGame(7));
    expect(JSON.stringify(newGame(7))).not.toBe(JSON.stringify(newGame(8)));
    expect(newGame(7, {})).toEqual(newGame(7));
  });

  it("spawns mostly tier 1 with the odd tier 2", () => {
    let ones = 0;
    let twos = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      for (const tier of newGame(seed).cells) {
        if (tier === 1) ones += 1;
        if (tier === 2) twos += 1;
      }
    }
    expect(ones + twos).toBe(1200);
    expect(twos / (ones + twos)).toBeGreaterThan(0.05);
    expect(twos / (ones + twos)).toBeLessThan(0.16);
  });
});

describe("makeState", () => {
  it("builds a state from a board and validates it", () => {
    const state = makeState(board([[0, 0, 3]]), 5);
    expect(state).toMatchObject({ best: 3, score: 0, moves: 0, won: false, rng: rngFrom(5) });
    expect(makeState(board([[0, 0, WIN_TIER]])).won).toBe(true);
    expect(() => makeState([1, 2, 3])).toThrow(RangeError);
    expect(() => makeState(board([[0, 0, MAX_TIER + 1]]))).toThrow(RangeError);
    expect(() => makeState(new Array(19).fill(1.5))).toThrow(RangeError);
  });
});

describe("applyMove", () => {
  it("slides, merges, scores and spawns exactly one tile", () => {
    const state = makeState(
      board([
        [0, 0, 1],
        [0, 1, 1],
      ]),
      3,
    );
    const { state: next, events } = applyMove(state, 5);
    expect(at(next.cells, 0, -2)).toBe(2);
    expect(next.score).toBe(4);
    expect(next.moves).toBe(1);
    expect(filled(next.cells)).toBe(2);
    expect(events.filter((e) => e.type === "spawn")).toHaveLength(1);
    expect(events.find((e) => e.type === "merge")).toMatchObject({
      to: cellIndex(0, -2),
      tier: 2,
      gain: 4,
    });
  });

  it("does not modify the state it is given", () => {
    const state = newGame(3);
    const copy = JSON.stringify(state);
    applyMove(state, legalMoves(state)[0] as 0);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("refuses a swipe where nothing moves or merges", () => {
    const state = makeState(
      board([
        [0, -2, 1],
        [0, -1, 2],
      ]),
    );
    expect(legalMoves(state)).not.toContain(5);
    expect(() => applyMove(state, 5)).toThrow(IllegalMoveError);
  });

  it("refuses anything that is not a direction", () => {
    const state = newGame(1);
    for (const move of [-1, 6, 1.5, "0", null, undefined, { illegal: true }]) {
      expect(() => applyMove(state, move as never)).toThrow(IllegalMoveError);
    }
  });

  it("spawns only on an empty cell, never on a tile or a cell the slide filled", () => {
    for (let seed = 0; seed < 40; seed += 1) {
      let state = newGame(seed);
      for (let i = 0; i < 60 && !isOver(state); i += 1) {
        const move = legalMoves(state)[i % legalMoves(state).length] as 0;
        const step = applyMove(state, move);
        const spawn = step.events.find((e) => e.type === "spawn");
        if (spawn?.type !== "spawn") throw new Error("no spawn");
        const slid = step.events.flatMap((e) =>
          e.type === "move" || e.type === "merge" ? [e.to] : [],
        );
        expect(slid).not.toContain(spawn.cell);
        expect(step.state.cells[spawn.cell]).toBe(spawn.tier);
        expect([1, 2]).toContain(spawn.tier);
        const merges = step.events.filter((e) => e.type === "merge").length;
        expect(filled(step.state.cells)).toBe(filled(state.cells) - merges + 1);
        state = step.state;
      }
    }
  });

  it("spawns on the only empty cell when the board is nearly full", () => {
    const cells = stuckBoard();
    cells[cellIndex(0, 0)] = cells[cellIndex(0, -1)] as number;
    const state = makeState(cells, 11);
    expect(isOver(state)).toBe(false);
    const step = applyMove(state, 5);
    const spawn = step.events.find((e) => e.type === "spawn");
    expect(spawn).toMatchObject({ cell: cellIndex(0, 2) });
    expect(filled(step.state.cells)).toBe(CELL_COUNT);
  });

  it("makes the next tier from a merge and reports milestones for new highest tiers", () => {
    const state = makeState(
      board([
        [0, 0, 3],
        [0, 1, 3],
      ]),
    );
    const { state: next, events } = applyMove(state, 5);
    expect(next.best).toBe(4);
    expect(events).toContainEqual({ type: "milestone", tier: 4 });
    // Tier 2 and below is never a milestone; a tier that is not new is not either.
    const low = applyMove(
      makeState(
        board([
          [0, 0, 1],
          [0, 1, 1],
        ]),
      ),
      5,
    );
    expect(low.events.some((e) => e.type === "milestone")).toBe(false);
    const known = applyMove(
      makeState(
        board([
          [0, 0, 3],
          [0, 1, 3],
          [1, 0, 6],
        ]),
      ),
      5,
    );
    expect(known.state.best).toBe(6);
    expect(known.events.some((e) => e.type === "milestone")).toBe(false);
  });

  it("wins when the queen tier is made, once, and play continues", () => {
    const state = makeState(
      board([
        [0, 0, WIN_TIER - 1],
        [0, 1, WIN_TIER - 1],
        [2, 0, 1],
      ]),
    );
    const win = applyMove(state, 5);
    expect(win.state.won).toBe(true);
    expect(win.state.best).toBe(WIN_TIER);
    expect(win.events.filter((e) => e.type === "win")).toHaveLength(1);
    expect(isOver(win.state)).toBe(false);
    const again = applyMove(win.state, legalMoves(win.state)[0] as 0);
    expect(again.state.won).toBe(true);
    expect(again.events.some((e) => e.type === "win")).toBe(false);
  });

  it("does not merge two tiles of the highest tier", () => {
    const state = makeState(
      board([
        [0, 0, MAX_TIER],
        [0, 1, MAX_TIER],
      ]),
    );
    const step = applyMove(state, 5);
    expect(step.events.some((e) => e.type === "merge")).toBe(false);
    expect(step.state.cells.filter((t) => t === MAX_TIER)).toHaveLength(2);
  });
});

describe("game over on the hex board", () => {
  it("is over on a full board with no equal neighbours, in all six directions", () => {
    const state = makeState(stuckBoard());
    expect(filled(state.cells)).toBe(CELL_COUNT);
    expect(legalMoves(state)).toEqual([]);
    expect(isOver(state)).toBe(true);
    for (const direction of [0, 1, 2, 3, 4, 5] as const) {
      expect(() => applyMove(state, direction)).toThrow(IllegalMoveError);
    }
  });

  it("is not over on a full board with one equal pair, and only that pair's line slides", () => {
    const { cells, direction } = onePairBoard();
    const state = makeState(cells);
    expect(isOver(state)).toBe(false);
    expect(legalMoves(state)).toEqual([direction, direction + 3].sort());
  });

  it("sees a pair that touches only along a diagonal line of the hex grid", () => {
    for (const [direction, [q, r]] of [
      [0, [1, -1]],
      [1, [1, 0]],
      [2, [0, 1]],
    ] as const) {
      const cells = stuckBoard();
      cells[cellIndex(q, r)] = cells[cellIndex(0, 0)] as number;
      expect(legalMoves(makeState(cells))).toContain(direction);
      expect(legalMoves(makeState(cells))).toContain(direction + 3);
    }
  });

  it("is not over while a hole remains, even with no equal neighbours", () => {
    const cells = stuckBoard();
    cells[cellIndex(0, 0)] = 0;
    const state = makeState(cells);
    expect(isOver(state)).toBe(false);
    expect(legalMoves(state).length).toBeGreaterThan(0);
  });

  it("emits a gameOver event on the move that fills the last hole", () => {
    // One merge leaves one hole; the spawn fills it and the board may lock.
    const { cells, direction } = onePairBoard();
    for (let seed = 0; seed < 300; seed += 1) {
      const step = applyMove(makeState(cells, seed), direction);
      const over = isOver(step.state);
      expect(step.events.some((e) => e.type === "gameOver")).toBe(over);
      expect(legalMoves(step.state).length === 0).toBe(over);
    }
    // A whole random game ends with that event, and with no other move left.
    const game = playRandom(newGame(5), 5);
    expect(game.events.at(-1)?.at(-1)).toEqual({ type: "gameOver" });
    expect(
      game.events.slice(0, -1).some((events) => events.some((e) => e.type === "gameOver")),
    ).toBe(false);
  });
});

describe("scores and names", () => {
  it("scores 2^tier per merge and reads score and best back from the state", () => {
    const state = makeState(
      board([
        [0, 0, 4],
        [0, 1, 4],
        [1, 0, 2],
        [1, 1, 2],
      ]),
    );
    const step = applyMove(state, 5);
    expect(scoreOf(step.state)).toBe(32 + 8);
    expect(bestOf(step.state)).toBe(5);
  });

  it("names tiers and values them 2^tier", () => {
    expect(tierName(1)).toBe("Pollen");
    expect(tierName(WIN_TIER)).toBe("Queen");
    expect(tierName(MAX_TIER)).not.toBe("");
    expect([tierName(0), tierName(MAX_TIER + 1), tierName(1.5)]).toEqual(["", "", ""]);
    expect(tierValue(3)).toBe(8);
  });
});
