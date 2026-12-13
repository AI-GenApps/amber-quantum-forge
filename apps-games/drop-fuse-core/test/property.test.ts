import { describe, expect, it } from "vitest";
import { findGroups } from "../src/board";
import {
  COLS,
  DROP_POINTS,
  type DropFuseEvent,
  type FuseEvent,
  legalMoves,
  MAX_CHAIN,
  MAX_TIER,
  QUEUE_LENGTH,
  ROWS,
  replay,
  type State,
} from "../src/index";
import { greedyPolicy, type Policy, play, randomPolicy, tileCount } from "./helpers/play";

const SEEDS = 220;

const checkStable = (state: State): void => {
  expect(state.cols).toHaveLength(COLS);
  for (const column of state.cols) {
    // Gravity: a column is a contiguous stack, so there is nothing floating by construction;
    // every cell holds a real tier and the stack fits the board.
    expect(column.length).toBeLessThanOrEqual(ROWS);
    for (const tier of column) {
      expect(Number.isInteger(tier)).toBe(true);
      expect(tier).toBeGreaterThanOrEqual(1);
      expect(tier).toBeLessThanOrEqual(MAX_TIER);
    }
  }
  // Chains always run to the end: nothing fusable is left behind.
  expect(findGroups(state.cols.map((c) => [...c]))).toEqual([]);
  expect(state.queue).toHaveLength(QUEUE_LENGTH);
  expect(JSON.parse(JSON.stringify(state))).toEqual(state);
};

const runSeed = (seed: number, policy: Policy): void => {
  const { states, events, moves, state: last } = play(seed, policy, 250);
  for (let i = 1; i < states.length; i += 1) {
    const before = states[i - 1] as State;
    const after = states[i] as State;
    const step = events[i - 1] as DropFuseEvent[];
    checkStable(after);

    // Score and the best tier never go down; the score gain is exactly the event points.
    expect(after.score).toBeGreaterThanOrEqual(before.score);
    expect(after.highest).toBeGreaterThanOrEqual(before.highest);
    expect(after.bestChain).toBeGreaterThanOrEqual(before.bestChain);
    const fuses = step.filter((e): e is FuseEvent => e.type === "fuse");
    const overflowed = step.some((e) => e.type === "overflow");
    const expected = fuses.reduce((sum, f) => sum + f.points, 0) + (overflowed ? 0 : DROP_POINTS);
    expect(after.score - before.score).toBe(expected);

    // Tile conservation: one tile in, each fuse removes size - 1, an overflow removes the dropped tile.
    const removed = fuses.reduce((sum, f) => sum + f.size - 1, 0);
    expect(tileCount(after)).toBe(tileCount(before) + 1 - removed - (overflowed ? 1 : 0));

    // Chains are bounded and numbered 1..n without gaps.
    const links = fuses.length === 0 ? 0 : Math.max(...fuses.map((f) => f.link));
    expect(links).toBeLessThanOrEqual(MAX_CHAIN);
    expect(after.lastChain).toBe(links);
    expect(new Set(fuses.map((f) => f.link)).size).toBe(links);
    for (const f of fuses) expect(f.multiplier).toBe(f.link);

    // Preview queue shifts by one; the dropped tile is the old head.
    expect(after.queue.slice(0, 2)).toEqual(before.queue.slice(1));
    expect(after.moves).toBe(before.moves + 1);
    expect(after.over).toBe(overflowed);
  }
  // Legal moves are empty exactly when the game is over; replay agrees with live play.
  expect(legalMoves(last).length === 0).toBe(last.over);
  expect(replay(seed, moves)).toEqual({
    valid: true,
    finished: last.over,
    score: last.score,
    best: last.highest,
    movesCount: moves.length,
  });
};

describe("properties over many seeds", () => {
  it(`random play, ${SEEDS} seeds: no illegal state, monotonic score, tile conservation`, () => {
    for (let seed = 0; seed < SEEDS; seed += 1) runSeed(seed * 2_654_435 + 17, randomPolicy(seed));
  });

  it(`greedy play, ${SEEDS} seeds: long games with chains stay consistent`, () => {
    for (let seed = 0; seed < SEEDS; seed += 1) runSeed(seed * 40_503 + 3, greedyPolicy);
  });

  it("the greedy policy really does reach deep tiers and long chains", () => {
    let deepest = 0;
    let longest = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      const { state } = play(seed, greedyPolicy, 400);
      deepest = Math.max(deepest, state.highest);
      longest = Math.max(longest, state.bestChain);
    }
    expect(deepest).toBeGreaterThanOrEqual(8);
    expect(longest).toBeGreaterThanOrEqual(3);
  });

  it("every game ends in a finite number of moves with a column-filling policy", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { state } = play(seed, () => seed % COLS, 5000);
      expect(state.over).toBe(true);
    }
  });
});
