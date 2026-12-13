import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  COLS,
  DROP_POINTS,
  isOver,
  landingRow,
  legalMoves,
  newGame,
  ROWS,
  type State,
  scoreOf,
  spawnCap,
} from "../src/index";
import { drawTile } from "../src/spawn";
import { deepFreeze, firstColumn, play, stateWith } from "./helpers/play";

describe("new game", () => {
  it("starts with an empty 5x7 board and a full queue", () => {
    const state = newGame(42);
    expect(COLS).toBe(5);
    expect(ROWS).toBe(7);
    expect(state.cols).toEqual([[], [], [], [], []]);
    expect(state.queue).toHaveLength(3);
    for (const tier of state.queue) expect([1, 2, 3]).toContain(tier);
    expect([state.score, state.moves, state.highest, state.lastChain]).toEqual([0, 0, 0, 0]);
    expect([state.won, state.over]).toEqual([false, false]);
    expect(scoreOf(state)).toBe(0);
    expect(bestOf(state)).toBe(0);
  });

  it("is plain JSON and the same for the same seed", () => {
    expect(JSON.parse(JSON.stringify(newGame(7)))).toEqual(newGame(7));
    expect(newGame(7)).toEqual(newGame(7));
    const queues = new Set(Array.from({ length: 40 }, (_, s) => newGame(s).queue.join("")));
    expect(queues.size).toBeGreaterThan(5);
  });

  it("offers every column until the game is over", () => {
    expect(legalMoves(newGame(1))).toEqual([0, 1, 2, 3, 4]);
    expect(legalMoves(stateWith([], [1, 1, 1], { over: true }))).toEqual([]);
    expect(isOver(stateWith([], [1, 1, 1], { over: true }))).toBe(true);
  });
});

describe("gravity and landing", () => {
  it("drops the tile to the lowest free cell of the column", () => {
    const state = stateWith([[1], [], [], [], []], [2, 3, 1]);
    expect(landingRow(state, 0)).toBe(1);
    expect(landingRow(state, 3)).toBe(0);
    const { state: next, events } = applyMove(state, 3);
    expect(next.cols).toEqual([[1], [], [], [2], []]);
    expect(events[0]).toEqual({ type: "drop", column: 3, row: 0, tier: 2 });
    const stacked = applyMove(next, 3);
    expect(stacked.state.cols[3]).toEqual([2, 3]);
    expect(stacked.events[0]).toEqual({ type: "drop", column: 3, row: 1, tier: 3 });
  });

  it("awards a point per placed tile and counts the move", () => {
    const { state } = applyMove(newGame(3), 2);
    expect(state.score).toBe(DROP_POINTS);
    expect(state.moves).toBe(1);
    expect(state.lastChain).toBe(0);
    expect(state.highest).toBe(newGame(3).queue[0]);
  });

  it("settles the tiles above a removed cell (no floating tiles)", () => {
    // Tier 2 dropped next to the 2 in column 0 fuses; the 3 above it falls one row.
    const state = stateWith([[2, 3], [], [], [], []], [2, 1, 1]);
    const { state: next, events } = applyMove(state, 1);
    const settle = events.find((e) => e.type === "settle" && e.link === 1);
    expect(settle).toEqual({
      type: "settle",
      link: 1,
      falls: [{ col: 0, from: 1, to: 0, tier: 3 }],
    });
    for (const column of next.cols) {
      expect(column.every((tier) => Number.isInteger(tier) && tier > 0)).toBe(true);
    }
  });

  it("does not mutate the state it is given", () => {
    const frozen = deepFreeze(stateWith([[2, 3], [], [], [], []], [2, 1, 1]));
    expect(() => applyMove(frozen, 1)).not.toThrow();
  });
});

describe("illegal moves", () => {
  const state = newGame(9);
  it.each([
    -1,
    5,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "2",
    null,
    undefined,
    {},
    [0],
  ])("rejects %j", (move) => {
    expect(() => applyMove(state, move as number)).toThrow(IllegalMoveError);
  });

  it("rejects any move once the game is over", () => {
    const over = stateWith([[1]], [1, 1, 1], { over: true });
    expect(() => applyMove(over, 0)).toThrow(IllegalMoveError);
  });
});

describe("overflow ends the game", () => {
  const full = [1, 2, 1, 2, 1, 2, 1]; // seven tiles, no equal neighbours

  it("a drop into a full column that cannot fuse is game over", () => {
    const state = stateWith([full, [], [], [], []], [3, 1, 1]);
    expect(landingRow(state, 0)).toBe(ROWS);
    const { state: next, events } = applyMove(state, 0);
    expect(next.over).toBe(true);
    expect(isOver(next)).toBe(true);
    expect(legalMoves(next)).toEqual([]);
    expect(next.cols[0]).toEqual(full);
    expect(events.map((e) => e.type)).toEqual(["drop", "overflow", "gameOver"]);
    expect(events[1]).toEqual({ type: "overflow", column: 0, tier: 3 });
    expect(next.score).toBe(0);
    expect(() => applyMove(next, 1)).toThrow(IllegalMoveError);
  });

  it("the fatal drop scores nothing, but earlier points stay", () => {
    const state = stateWith([full, [], [], [], []], [3, 1, 1], { score: 120 });
    expect(applyMove(state, 0).state.score).toBe(120);
  });

  it("a full column is survivable when the drop fuses with its top tile", () => {
    const state = stateWith([full, [], [], [], []], [1, 1, 1]);
    const { state: next, events } = applyMove(state, 0);
    expect(next.over).toBe(false);
    expect(next.cols[0]).toEqual([1, 2, 1, 2, 1, 3]);
    expect(events.some((e) => e.type === "overflow")).toBe(false);
    // The fused 2 settles onto the 2 below it: the chain continues and frees the column further.
    expect(events.filter((e) => e.type === "fuse")).toHaveLength(2);
  });

  it("only the landing column can overflow, and other full columns stay legal", () => {
    const other = [3, 4, 3, 4, 3, 4, 3];
    const state = stateWith([full, other, [], [], []], [1, 2, 3], { over: false });
    const { state: next } = applyMove(state, 2);
    expect(next.over).toBe(false);
    expect(legalMoves(next)).toEqual([0, 1, 2, 3, 4]);
  });

  it("plays a whole game to an overflow with the simplest policy", () => {
    const { state, moves } = play(5, firstColumn, 2000);
    expect(state.over).toBe(true);
    expect(moves.length).toBeGreaterThan(5);
    expect(state.cols[0]?.length).toBeLessThanOrEqual(ROWS);
  });
});

describe("win", () => {
  it("is set when a fuse reaches the win tier, once, and play goes on", () => {
    const state = stateWith([[9], [], [], [], []], [9, 1, 1]);
    const { state: next, events } = applyMove(state, 1);
    expect(next.won).toBe(true);
    expect(next.highest).toBe(10);
    expect(events.map((e) => e.type)).toEqual(["drop", "fuse", "settle", "milestone", "win"]);
    expect(next.over).toBe(false);
    const again = stateWith([[10], [], [], [], []], [10, 1, 1], { won: true });
    expect(applyMove(again, 1).events.some((e) => e.type === "win")).toBe(false);
    expect(applyMove(again, 1).state.won).toBe(true);
  });
});

describe("spawn tiers", () => {
  it("grow with the highest tier reached", () => {
    expect([spawnCap(0), spawnCap(5), spawnCap(6), spawnCap(8), spawnCap(9), spawnCap(12)]).toEqual(
      [3, 3, 4, 4, 5, 5],
    );
  });

  it.each([
    [0, 3],
    [6, 4],
    [9, 5],
  ])("draws only tiers up to the cap (highest %i, cap %i) and reaches it", (highest, cap) => {
    let rng = 123;
    const seen = new Set<number>();
    for (let i = 0; i < 600; i += 1) {
      const draw = drawTile(rng, highest);
      rng = draw.state;
      seen.add(draw.value);
    }
    expect(Math.max(...seen)).toBe(cap);
    expect(Math.min(...seen)).toBe(1);
  });
});

describe("state helpers", () => {
  it("scoreOf and bestOf read the state", () => {
    const state: State = stateWith([], [1, 1, 1], { score: 77, highest: 6 });
    expect(scoreOf(state)).toBe(77);
    expect(bestOf(state)).toBe(6);
  });
});
