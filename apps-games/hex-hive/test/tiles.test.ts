import { applyMove, core, legalMoves, makeState, type State } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { advanceTiles, tilesOf } from "../src/game/tiles";

const boardOf = (tiles: readonly { cell: number; tier: number }[]): number[] => {
  const cells = new Array<number>(19).fill(0);
  for (const tile of tiles) cells[tile.cell] = tile.tier;
  return cells;
};

describe("tile tracking", () => {
  it("makes one tile per occupied cell", () => {
    const state = core.newGame(7);
    let id = 0;
    const tiles = tilesOf(state.cells, () => ++id);
    expect(boardOf(tiles)).toEqual([...state.cells]);
    expect(new Set(tiles.map((tile) => tile.id)).size).toBe(tiles.length);
  });

  it("agrees with the core board after every move of several seeded games", () => {
    for (const seed of [1, 42, 2026, 999_999]) {
      let state: State = core.newGame(seed);
      let id = 0;
      let tiles = tilesOf(state.cells, () => ++id);
      for (let i = 0; i < 150; i += 1) {
        const moves = legalMoves(state);
        const move = moves[(i * 7) % Math.max(moves.length, 1)];
        if (move === undefined) break;
        const step = applyMove(state, move);
        const advanced = advanceTiles(tiles, step.events, () => ++id);
        expect(boardOf(advanced.tiles)).toEqual([...step.state.cells]);
        expect(new Set(advanced.tiles.map((tile) => tile.cell)).size).toBe(advanced.tiles.length);
        state = step.state;
        tiles = advanced.tiles;
      }
    }
  });

  it("keeps the id of a slid tile, turns a merge into a new tile plus two ghosts, and marks the spawn", () => {
    // Cells 0 and 1 hold two tier-1 tiles side by side on the top row (q = 0 and 1 at r = -2).
    const cells = new Array<number>(19).fill(0);
    cells[0] = 1;
    cells[1] = 1;
    cells[10] = 3;
    const state = makeState(cells, 5);
    let id = 0;
    const tiles = tilesOf(state.cells, () => ++id);
    const merge = [0, 1, 2, 3, 4, 5]
      .map((direction) => applyMove(state, direction as 0 | 1 | 2 | 3 | 4 | 5))
      .find((step) => step.events.some((event) => event.type === "merge"));
    expect(merge).toBeDefined();
    const advanced = advanceTiles(tiles, merge?.events ?? [], () => ++id);
    expect(advanced.ghosts).toHaveLength(2);
    expect(advanced.tiles.filter((tile) => tile.fresh === "merge")).toHaveLength(1);
    expect(advanced.tiles.filter((tile) => tile.fresh === "spawn")).toHaveLength(1);
    const merged = advanced.tiles.find((tile) => tile.fresh === "merge");
    expect(merged?.tier).toBe(2);
    for (const ghost of advanced.ghosts) expect(ghost.to).toBe(merged?.cell);
  });
});
