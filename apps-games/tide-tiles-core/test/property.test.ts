import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  CELLS,
  isOver,
  legalMoves,
  MAX_TIDE,
  MAX_TIER,
  MOVES,
  type Move,
  newGame,
  replay,
  SIZE,
  type State,
  type TideEvent,
  tileValue,
} from "../src/index";
import { DOWN, LEFT, play, RIGHT, scrambled, UP } from "./helpers";

const SEEDS = 240;
const total = (board: readonly number[]) =>
  board.reduce((sum, tier) => sum + (tier > 0 ? tileValue(tier) : 0), 0);

/** Prefers the corner: the first legal move of a fixed order, a stronger player than random swipes. */
const corner = (legal: readonly Move[]): Move =>
  [LEFT, DOWN, RIGHT, UP].find((m) => legal.includes(m)) as Move;

interface Totals {
  moves: number;
  recedes: number;
  rises: number;
  finished: number;
  merges: number;
}

const checkStep = (before: State, after: State, events: readonly TideEvent[]) => {
  // Shape and bounds.
  expect(after.board).toHaveLength(CELLS);
  expect(after.board.every((t) => Number.isInteger(t) && t >= 0 && t <= MAX_TIER)).toBe(true);
  expect(after.tide).toBeGreaterThanOrEqual(0);
  expect(after.tide).toBeLessThanOrEqual(MAX_TIDE);
  expect(after.swipes).toBe(before.swipes + 1);
  // Score never goes down and equals the points of the merges announced.
  const points = events.reduce((s, e) => s + (e.type === "merge" ? e.points : 0), 0);
  expect(after.score).toBe(before.score + points);
  expect(after.top).toBeGreaterThanOrEqual(before.top);
  expect(after.top).toBe(Math.max(...after.board, before.top));
  // Frozen tiles are identical before and after: any cell under water both before and after.
  const frozenFrom = SIZE - Math.min(before.tide, after.tide);
  for (let cell = frozenFrom * SIZE; cell < CELLS; cell += 1) {
    expect(after.board[cell]).toBe(before.board[cell]);
  }
  // Even the rows that thaw are untouched by the slide itself: only a spawn may land in them.
  const spawns = events.filter((e) => e.type === "spawn");
  expect(spawns.length).toBeLessThanOrEqual(1);
  for (let cell = (SIZE - before.tide) * SIZE; cell < CELLS; cell += 1) {
    const spawnedHere = spawns.some((e) => e.type === "spawn" && e.at === cell);
    if (!spawnedHere) expect(after.board[cell]).toBe(before.board[cell]);
  }
  // A spawn lands on an empty cell above the water, and the value is conserved otherwise.
  let spawned = 0;
  for (const event of spawns) {
    if (event.type !== "spawn") continue;
    expect(after.board[event.at]).toBe(event.tier);
    expect(Math.floor(event.at / SIZE)).toBeLessThan(SIZE - after.tide);
    expect(event.tier === 1 || event.tier === 2).toBe(true);
    spawned += tileValue(event.tier);
  }
  expect(total(after.board)).toBe(total(before.board) + spawned);
  expect(after.board.filter((t) => t > 0).length).toBe(
    before.board.filter((t) => t > 0).length -
      events.filter((e) => e.type === "merge").length +
      spawns.length,
  );
  // The tide only moves on schedule, by one row.
  const rises = events.filter((e) => e.type === "tide-rise").length;
  const recedes = events.filter((e) => e.type === "tide-recede").length;
  expect(rises).toBeLessThanOrEqual(1);
  expect(recedes).toBeLessThanOrEqual(1);
  expect(after.tide).toBe(before.tide + rises - recedes);
  expect(rises === 1).toBe(after.swipes % 8 === 0 && before.tide - recedes < MAX_TIDE);
  if (recedes === 1) {
    expect(events.some((e) => e.type === "merge" && e.tier >= 6)).toBe(true);
  } else if (before.tide > 0) {
    expect(events.some((e) => e.type === "merge" && e.tier >= 6)).toBe(false);
  }
};

const run = (
  seed: number,
  pick: (legal: readonly Move[], turn: number) => Move,
  limit: number,
  t: Totals,
) => {
  let state = newGame(seed);
  const moves: Move[] = [];
  while (moves.length < limit) {
    const legal = legalMoves(state);
    expect(isOver(state)).toBe(legal.length === 0);
    if (legal.length === 0) break;
    const move = pick(legal, moves.length);
    const step = applyMove(state, move);
    checkStep(state, step.state, step.events);
    t.merges += step.events.filter((e) => e.type === "merge").length;
    t.recedes += step.events.filter((e) => e.type === "tide-recede").length;
    t.rises += step.events.filter((e) => e.type === "tide-rise").length;
    state = step.state;
    moves.push(move);
  }
  t.moves += moves.length;
  if (isOver(state)) t.finished += 1;
  // Replay equals live play.
  const replayed = replay(seed, moves);
  expect(replayed).toMatchObject({
    valid: true,
    score: state.score,
    best: state.top,
    movesCount: moves.length,
  });
  expect(replayed.finished).toBe(isOver(state));
  return state;
};

describe(`property tests over ${SEEDS} seeds`, () => {
  it("keeps every state legal with random swipes", () => {
    const t: Totals = { moves: 0, recedes: 0, rises: 0, finished: 0, merges: 0 };
    for (let seed = 1; seed <= SEEDS; seed += 1) run(seed * 7919, scrambled(seed), 1500, t);
    expect(t.moves).toBeGreaterThan(SEEDS * 30);
    expect(t.rises).toBeGreaterThan(SEEDS);
    expect(t.finished).toBeGreaterThan(SEEDS / 2);
  });

  it("keeps every state legal with a corner strategy, which also makes the tide recede", () => {
    const t: Totals = { moves: 0, recedes: 0, rises: 0, finished: 0, merges: 0 };
    for (let seed = 1; seed <= 80; seed += 1) run(seed * 104729, corner, 4000, t);
    expect(t.recedes).toBeGreaterThan(0);
    expect(t.rises).toBeGreaterThan(80);
    expect(t.merges).toBeGreaterThan(1000);
  });

  it("agrees on legality: exactly the moves in legalMoves are accepted", () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const live = play(seed, scrambled(seed), 60);
      for (const state of live.states) {
        const legal = legalMoves(state);
        for (const move of MOVES) {
          if (legal.includes(move)) expect(() => applyMove(state, move)).not.toThrow();
          else expect(() => applyMove(state, move)).toThrow(IllegalMoveError);
        }
      }
    }
  });

  it("never mutates a state and keeps states plain JSON", () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const live = play(seed, scrambled(seed + 1), 40);
      for (const state of live.states) {
        const json = JSON.stringify(state);
        const move = legalMoves(state)[0];
        if (move !== undefined) applyMove(state, move);
        expect(JSON.stringify(state)).toBe(json);
        expect(JSON.parse(json)).toEqual(state);
      }
    }
  });

  it("is deterministic: two plays of the same seed and policy are identical", () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const a = play(seed, scrambled(seed), 80);
      const b = play(seed, scrambled(seed), 80);
      expect(b.moves).toEqual(a.moves);
      expect(b.final).toEqual(a.final);
    }
  });
});
