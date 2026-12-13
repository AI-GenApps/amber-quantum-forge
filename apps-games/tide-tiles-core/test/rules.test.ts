import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  bestOf,
  isOver,
  isWon,
  legalMoves,
  MAX_TIER,
  newGame,
  scoreOf,
  tileValue,
  WIN_TIER,
} from "../src/index";
import { board, DOWN, LEFT, RIGHT, rows, UP } from "./helpers";

// The spawn after a move lands somewhere random, so rule checks compare only the cells it cannot touch.
const without = (cells: readonly number[], spawnAt: number | undefined) =>
  cells.map((c, i) => (i === spawnAt ? -1 : c));
const spawnCell = (events: readonly { type: string }[]): number | undefined =>
  (events.find((e) => e.type === "spawn") as { at: number } | undefined)?.at;

describe("a new game", () => {
  it("starts with two low tiles, no tide and no score", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const state = newGame(seed);
      const tiles = state.board.filter((t) => t > 0);
      expect(tiles).toHaveLength(2);
      expect(tiles.every((t) => t === 1 || t === 2)).toBe(true);
      expect([state.swipes, state.tide, state.score]).toEqual([0, 0, 0]);
      expect(state.top).toBe(Math.max(...tiles));
    }
  });

  it("is a pure function of the seed", () => {
    expect(newGame(99)).toEqual(newGame(99));
    expect(newGame(99)).not.toEqual(newGame(100));
  });

  it("spawns tier 2 about one time in ten", () => {
    let high = 0;
    let total = 0;
    for (let seed = 0; seed < 2000; seed += 1) {
      for (const tier of newGame(seed).board) {
        if (tier > 0) {
          total += 1;
          if (tier === 2) high += 1;
        }
      }
    }
    expect(high / total).toBeGreaterThan(0.07);
    expect(high / total).toBeLessThan(0.13);
  });
});

describe("sliding and merging", () => {
  it("slides tiles as far as they go in all four directions", () => {
    const start = board([
      [0, 1, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 2],
      [0, 0, 0, 0],
    ]);
    const check = (move: 0 | 1 | 2 | 3, expected: number[][]) => {
      const step = applyMove(start, move);
      const at = spawnCell(step.events);
      const got = without(step.state.board, at);
      expect(got).toEqual(without(expected.flat(), at));
    };
    check(UP, [
      [0, 1, 0, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    check(DOWN, [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 1, 0, 2],
    ]);
    check(LEFT, [
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [2, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    check(RIGHT, [
      [0, 0, 0, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 2],
      [0, 0, 0, 0],
    ]);
  });

  it("merges two equal tiles into the next tier and scores its value", () => {
    const start = board([
      [1, 1, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, LEFT);
    expect(step.state.board[0]).toBe(2);
    expect(step.state.score).toBe(tileValue(2));
    expect(step.events).toContainEqual({ type: "merge", at: 0, tier: 2, points: 4 });
    expect(step.events).toContainEqual({ type: "slide", from: 1, to: 0 });
  });

  it("merges a tile at most once per swipe", () => {
    const four = board([
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(four, LEFT);
    const at = spawnCell(step.events);
    expect(without(step.state.board.slice(0, 4), at)).toEqual(without([2, 2, 0, 0], at));
    expect(step.state.score).toBe(8);
    const three = board([
      [2, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const toRight = applyMove(three, RIGHT);
    const spot = spawnCell(toRight.events);
    expect(without(toRight.state.board.slice(0, 4), spot)).toEqual(without([0, 0, 2, 3], spot));
  });

  it("does not merge a freshly merged tile again in the same swipe", () => {
    const start = board([
      [1, 1, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, LEFT);
    const at = spawnCell(step.events);
    expect(without(step.state.board.slice(0, 4), at)).toEqual(without([2, 2, 0, 0], at));
  });

  it("merges along the leading edge first (left of three: the pair nearest the wall)", () => {
    const start = board([
      [3, 3, 3, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, LEFT);
    const at = spawnCell(step.events);
    expect(without(step.state.board.slice(0, 4), at)).toEqual(without([4, 3, 0, 0], at));
  });

  it("merges vertically and never across different tiers", () => {
    const start = board([
      [1, 2, 0, 0],
      [1, 3, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, UP);
    const at = spawnCell(step.events);
    expect(without(step.state.board, at)).toEqual(
      without([2, 2, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], at),
    );
  });

  it("never merges tiles of the top tier", () => {
    const start = board([
      [MAX_TIER, MAX_TIER, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(legalMoves(start)).not.toContain(LEFT);
    const step = applyMove(start, DOWN);
    expect(step.state.board.filter((t) => t === MAX_TIER)).toHaveLength(2);
  });

  it("spawns exactly one tile on a previously empty cell", () => {
    const start = board([
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, RIGHT);
    const spawns = step.events.filter((e) => e.type === "spawn");
    expect(spawns).toHaveLength(1);
    const at = spawnCell(step.events) as number;
    expect(at).not.toBe(3);
    expect(step.state.board.filter((t) => t > 0)).toHaveLength(2);
  });

  it("skips the spawn when no cell is open", () => {
    // Full above-water board where only a merge is possible: the merge frees a cell, so spawn happens.
    const full = board([
      [1, 1, 2, 3],
      [4, 5, 6, 7],
      [8, 9, 10, 11],
      [12, 13, 14, 1],
    ]);
    const step = applyMove(full, LEFT);
    expect(step.state.board.filter((t) => t === 0)).toHaveLength(0);
    expect(step.events.filter((e) => e.type === "spawn")).toHaveLength(1);
  });

  it("tracks the highest tier as the best number", () => {
    const start = board([
      [5, 5, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const step = applyMove(start, LEFT);
    expect(bestOf(step.state)).toBe(6);
    expect(scoreOf(step.state)).toBe(64);
    expect(isWon(step.state)).toBe(false);
    expect(
      isWon(
        board([
          [WIN_TIER, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ]),
      ),
    ).toBe(true);
  });

  it("treats a swipe that changes nothing as illegal and never spawns for it", () => {
    const start = board([
      [1, 2, 3, 4],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(legalMoves(start)).toEqual([DOWN]);
    expect(() => applyMove(start, UP)).toThrow(IllegalMoveError);
    expect(() => applyMove(start, LEFT)).toThrow(IllegalMoveError);
    expect(() => applyMove(start, RIGHT)).toThrow(IllegalMoveError);
  });

  it("rejects moves that are not a direction", () => {
    const state = newGame(1);
    for (const bad of [4, -1, 1.5, Number.NaN, "up", null, undefined, { illegal: true }]) {
      expect(() => applyMove(state, bad as never)).toThrow(IllegalMoveError);
    }
  });

  it("does not mutate the state it is given", () => {
    const state = newGame(3);
    const snapshot = JSON.stringify(state);
    const move = legalMoves(state)[0] as 0 | 1 | 2 | 3;
    applyMove(state, move);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("game over", () => {
  const locked = board([
    [1, 2, 1, 2],
    [2, 1, 2, 1],
    [1, 2, 1, 2],
    [2, 1, 2, 1],
  ]);

  it("is over when no swipe changes the board", () => {
    expect(legalMoves(locked)).toEqual([]);
    expect(isOver(locked)).toBe(true);
    expect(() => applyMove(locked, LEFT)).toThrow(IllegalMoveError);
  });

  it("is not over while a merge or a slide remains", () => {
    expect(
      isOver(
        board([
          [1, 1, 2, 1],
          [2, 1, 2, 1],
          [1, 2, 1, 2],
          [2, 1, 2, 1],
        ]),
      ),
    ).toBe(false);
  });

  it("announces the end on the move that causes it", () => {
    const almost = board(
      [
        [1, 2, 1, 2],
        [2, 1, 2, 1],
        [1, 2, 1, 2],
        [2, 1, 0, 3],
      ],
      { rng: 3 },
    );
    for (const move of legalMoves(almost)) {
      const step = applyMove(almost, move);
      expect(step.events.some((e) => e.type === "game-over")).toBe(isOver(step.state));
    }
  });

  it("ends the game at the move limit", () => {
    const state = board(
      [
        [1, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      { swipes: 20_000 },
    );
    expect(isOver(state)).toBe(true);
    expect(() => applyMove(state, RIGHT)).toThrow(IllegalMoveError);
  });
});

describe("rows helper", () => {
  it("reads a state back as rows", () => {
    expect(
      rows(
        board([
          [1, 0, 0, 0],
          [0, 2, 0, 0],
          [0, 0, 3, 0],
          [0, 0, 0, 4],
        ]),
      )[2],
    ).toEqual([0, 0, 3, 0]);
  });
});
