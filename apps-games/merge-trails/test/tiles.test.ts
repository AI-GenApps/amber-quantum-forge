import { rngInt } from "@web-games/arcade-contract";
import {
  applyMove,
  legalMoves,
  levelSeed,
  newGame,
  type Options,
  type State,
} from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import { advanceTiles, createCounter, tilesFromCells } from "../src/board/tiles";

/** Plays up to `count` seeded random legal moves, checking the tiles after every one. */
const checkGame = (
  seed: number,
  options: Options,
  count: number,
): { merges: number; moves: number } => {
  let state: State = newGame(seed, options);
  const counter = createCounter();
  let tiles = tilesFromCells(state.cells, counter);
  let pick = seed ^ 0x5bd1e995;
  let merges = 0;
  let moves = 0;
  for (let i = 0; i < count; i += 1) {
    const legal = legalMoves(state);
    if (legal.length === 0) break;
    const draw = rngInt(pick, legal.length);
    pick = draw.state;
    const step = applyMove(state, legal[draw.value] as number);
    const next = advanceTiles(tiles, step.events, step.state.cells, counter, true);
    expect(next.rebuilt).toBe(false);
    const live = next.tiles.filter((tile) => tile.phase !== "ghost");
    expect(live.length).toBe(step.state.cells.filter((cell) => cell >= 1 && cell <= 13).length);
    merges += step.events.filter((event) => event.type === "merge").length;
    moves += 1;
    state = step.state;
    tiles = live;
  }
  return { merges, moves };
};

describe("tile tracking", () => {
  it("explains every move of every campaign level with its events", () => {
    let merges = 0;
    for (let level = 1; level <= 40; level += 1) {
      merges += checkGame(levelSeed(level), { mode: "level", level }, 60).merges;
    }
    expect(merges).toBeGreaterThan(100);
  });

  it("explains endless and daily games, on both board sizes", () => {
    expect(checkGame(11, { mode: "endless", size: 4 }, 400).merges).toBeGreaterThan(50);
    expect(checkGame(12, { mode: "endless", size: 5 }, 400).merges).toBeGreaterThan(50);
    for (let seed = 1; seed <= 10; seed += 1) checkGame(seed * 977, { mode: "daily" }, 300);
  });

  it("keeps a tile's identity while it slides and leaves ghosts for merged tiles", () => {
    const state = newGame(1, { mode: "level", level: 2 });
    const counter = createCounter();
    const before = tilesFromCells(state.cells, counter);
    const step = applyMove(state, legalMoves(state)[0] as number);
    const next = advanceTiles(before, step.events, step.state.cells, counter, true);
    const ids = new Set(before.map((tile) => tile.id));
    const kept = next.tiles.filter((tile) => ids.has(tile.id) && tile.phase === "idle");
    expect(
      kept.length + next.tiles.filter((tile) => tile.phase === "ghost").length,
    ).toBeGreaterThan(0);
    const still = advanceTiles(before, step.events, step.state.cells, counter, false);
    expect(still.tiles.every((tile) => tile.phase === "idle")).toBe(true);
    expect(still.effects).toEqual([]);
  });

  it("falls back to a rebuild when events do not match the cells", () => {
    const state = newGame(3, { mode: "endless", size: 4 });
    const counter = createCounter();
    const before = tilesFromCells(state.cells, counter);
    const wrong = new Array<number>(16).fill(0);
    wrong[0] = 5;
    const result = advanceTiles(before, [], wrong, counter, true);
    expect(result.rebuilt).toBe(true);
    expect(result.tiles.map((tile) => [tile.cell, tile.tier])).toEqual([[0, 5]]);
  });
});
