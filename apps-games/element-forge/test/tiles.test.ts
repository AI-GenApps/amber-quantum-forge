import { core, EMPTY, UP } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import { advanceModel, boardOfModel, modelFromBoard } from "../src/board/tiles";

describe("tile model", () => {
  it("builds one tile per filled cell", () => {
    const board = new Array<number>(16).fill(EMPTY);
    board[0] = 1;
    board[5] = 13;
    const model = modelFromBoard(board);
    expect(model.tiles.map((tile) => [tile.cell, tile.value])).toEqual([
      [0, 1],
      [5, 13],
    ]);
    expect(new Set(model.tiles.map((tile) => tile.id)).size).toBe(2);
  });

  it("matches the core board after every move of many games", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      let state = core.newGame(seed);
      let model = modelFromBoard(state.board);
      for (let step = 0; step < 150 && !core.isOver(state); step += 1) {
        const legal = core.legalMoves(state);
        const move = legal[(seed + step) % legal.length] as number;
        const outcome = core.applyMove(state, move);
        model = advanceModel(model, outcome.events);
        state = outcome.state;
        expect(boardOfModel(model, 16)).toEqual([...state.board]);
        const live = model.tiles.filter((tile) => !tile.absorbed);
        expect(new Set(live.map((tile) => tile.cell)).size).toBe(live.length);
      }
    }
  });

  it("keeps the id of a tile that slides and marks merged pairs as absorbed", () => {
    const board = new Array<number>(16).fill(EMPTY);
    board[8] = 1;
    board[12] = 1;
    board[3] = 2;
    const model = modelFromBoard(board);
    const ids = new Map(model.tiles.map((tile) => [tile.cell, tile.id]));
    const outcome = core.applyMove({ ...core.newGame(1), board, moves: 0, discovered: 0b111 }, UP);
    const next = advanceModel(model, outcome.events);
    const absorbed = next.tiles.filter((tile) => tile.absorbed);
    expect(absorbed.map((tile) => tile.id).sort()).toEqual([ids.get(8), ids.get(12)].sort());
    const merged = next.tiles.find((tile) => tile.entrance === "merge");
    expect(merged?.value).toBe(2);
    expect(next.tiles.some((tile) => tile.entrance === "spawn")).toBe(true);
    const stayed = next.tiles.find((tile) => tile.id === ids.get(3));
    expect(stayed?.cell).toBe(3);
  });

  it("drops the absorbed tiles of the previous move", () => {
    const board = new Array<number>(16).fill(EMPTY);
    board[0] = 1;
    board[1] = 1;
    const model = modelFromBoard(board);
    const state = { ...core.newGame(7), board, moves: 0 };
    const first = core.applyMove(state, 3);
    const afterFirst = advanceModel(model, first.events);
    expect(afterFirst.tiles.some((tile) => tile.absorbed)).toBe(true);
    const move = core.legalMoves(first.state)[0] as number;
    const second = core.applyMove(first.state, move);
    const afterSecond = advanceModel(afterFirst, second.events);
    expect(afterSecond.tiles.filter((tile) => tile.absorbed).length).toBe(
      second.events.filter((event) => event.type === "merge").length * 2,
    );
  });
});
