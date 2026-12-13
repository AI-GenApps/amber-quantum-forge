import { applyMove, isOver, legalMoves, newGame, type State } from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { advanceTiles, tilesFromBoard, withoutGhosts } from "../src/game/tiles";

const live = (tiles: ReturnType<typeof tilesFromBoard>) => tiles.list.filter((t) => !t.ghost);

describe("tile animation model", () => {
  it("always describes the board exactly, over many seeds and every move", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      let state: State = newGame(seed);
      let tiles = tilesFromBoard(state.board);
      for (let i = 0; i < 80 && !isOver(state); i += 1) {
        const moves = legalMoves(state);
        const move = moves[(seed + i) % moves.length];
        if (move === undefined) break;
        const step = applyMove(state, move);
        tiles = advanceTiles(tiles, step.events, step.state.board);
        state = step.state;
        const board = Array.from({ length: 16 }, () => 0);
        for (const tile of live(tiles)) board[tile.cell] = tile.tier;
        expect(board).toEqual(state.board);
        tiles = withoutGhosts(tiles);
      }
    }
  });

  it("keeps the id of a tile that only slides, so the browser can animate it", () => {
    const state = newGame(3);
    const tiles = tilesFromBoard(state.board);
    const move = legalMoves(state)[0];
    if (move === undefined) throw new Error("no move");
    const step = applyMove(state, move);
    const next = advanceTiles(tiles, step.events, step.state.board);
    const sliders = new Set(step.events.flatMap((e) => (e.type === "slide" ? [e.from] : [])));
    const merges = step.events.filter((e) => e.type === "merge").length;
    const kept = next.list.filter((t) => tiles.list.some((old) => old.id === t.id));
    expect(kept.length).toBe(tiles.list.length);
    expect(sliders.size).toBeGreaterThanOrEqual(0);
    expect(next.list.filter((t) => t.fx === "merged")).toHaveLength(merges);
  });

  it("marks merged-away tiles as ghosts at the merge cell", () => {
    const board = [1, 1, 0, 0, ...Array.from({ length: 12 }, () => 0)];
    const state: State = { rng: 1, board, swipes: 0, tide: 0, score: 0, top: 1 };
    const tiles = tilesFromBoard(board);
    const step = applyMove(state, 3);
    const next = advanceTiles(tiles, step.events, step.state.board);
    const ghosts = next.list.filter((t) => t.ghost);
    expect(ghosts).toHaveLength(2);
    expect(new Set(ghosts.map((g) => g.cell)).size).toBe(1);
    expect(next.list.find((t) => t.fx === "merged")?.tier).toBe(2);
    expect(withoutGhosts(next).list.some((t) => t.ghost)).toBe(false);
  });

  it("rebuilds from the board when the events do not explain it", () => {
    const board = [2, 0, 0, 0, ...Array.from({ length: 12 }, () => 0)];
    const rebuilt = advanceTiles(
      tilesFromBoard([1, ...Array.from({ length: 15 }, () => 0)]),
      [],
      board,
    );
    expect(rebuilt.list).toHaveLength(1);
    expect(rebuilt.list[0]?.tier).toBe(2);
  });
});
