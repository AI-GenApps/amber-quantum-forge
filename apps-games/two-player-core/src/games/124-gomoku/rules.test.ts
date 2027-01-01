import { describe, expect, it } from "vitest";
import type { Seat } from "../../match/seats";
import { at, fresh, makeRng, play, position } from "./helpers.testkit";
import { core, winningCells } from "./index";
import type { GomokuState } from "./types";

const put = (state: GomokuState, cell: number) =>
  core.apply(state, state.turn as Seat, { cell }, { rng: makeRng(0) });

/** Colours in pairs along a row and alternating down a column: nobody ever gets five. */
const blocked = (cell: number) => 1 + ((((cell % 15) >> 1) + Math.floor(cell / 15)) % 2);

describe("124 gomoku: rules", () => {
  it("starts empty with the first seat to move, and either seat may start", () => {
    expect(fresh("p1").cells).toEqual(Array(225).fill(0));
    expect(fresh("p2").turn).toBe("p2");
    expect(core.legalActions?.(fresh(), "p1")).toHaveLength(225);
    expect(core.legalActions?.(fresh(), "p2")).toEqual([]);
  });

  it("places one stone, passes the turn and keeps the input as it was", () => {
    const start = fresh();
    const before = structuredClone(start);
    const next = put(start, at(3, 4));
    expect(start).toEqual(before);
    expect(next).toMatchObject({ turn: "p2", moves: 1, last: at(3, 4), winner: null });
    expect(next.cells[at(3, 4)]).toBe(1);
    expect(put(next, 0).cells[0]).toBe(2);
  });

  it("refuses taken points, points off the board and moves out of turn", () => {
    const state = play([at(7, 7)]);
    for (const cell of [at(7, 7), -1, 225, 1.5, Number.NaN]) {
      expect(core.isLegal(state, "p2", { cell })).toBe(false);
      expect(() => put(state, cell)).toThrow(RangeError);
    }
    expect(core.isLegal(state, "p1", { cell: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { cell: 0 })).toBe(true);
  });

  it.each([
    ["row", 1, 0],
    ["column", 0, 1],
    ["falling diagonal", 1, 1],
    ["rising diagonal", -1, 1],
  ])("wins with five in a %s, completed in the middle or at an end", (_name, dx, dy) => {
    const line = [0, 1, 2, 3, 4].map((i) => at(6 + dx * i, 2 + dy * i));
    for (const last of [0, 2, 4]) {
      const state = position(
        line.filter((_, i) => i !== last),
        [at(0, 14), at(1, 14), at(2, 14), at(3, 13)],
      );
      expect(state.winner).toBeNull();
      const won = put(state, line[last] as number);
      expect(won.winner).toBe("p1");
      expect(won.turn).toBeNull();
      expect(won.line).toEqual([...line].sort((a, b) => a - b));
      expect(core.outcome(won)).toEqual({ winner: "p1" });
      expect(core.actor(won)).toBeNull();
      expect(core.legalActions?.(won, "p1")).toEqual([]);
      expect(core.legalActions?.(won, "p2")).toEqual([]);
    }
  });

  it("does not win with four, and counts six or more as a win", () => {
    const three = [0, 1, 2].map((x) => at(x, 0));
    expect(put(position(three, []), at(3, 0)).winner).toBeNull();
    const six = position(
      [0, 1, 2, 4, 5].map((x) => at(x, 0)),
      [],
    );
    const won = put(six, at(3, 0));
    expect(won.winner).toBe("p1");
    expect(won.line).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("does not run a line across an edge of the board", () => {
    // Cells 12 to 16 follow each other in the list but wrap from one row to the next.
    expect(put(position([12, 13, 14, 15], []), 16).winner).toBeNull();
    const diagonal = [at(13, 0), at(14, 1), at(0, 3), at(1, 4)];
    expect(put(position(diagonal, []), at(0, 2)).winner).toBeNull();
  });

  it("holds every cell of two lines made by one stone, ascending", () => {
    const row = [0, 1, 2, 3].map((x) => at(x, 7));
    const column = [3, 4, 5, 6].map((y) => at(4, y));
    const won = put(position([...row, ...column], []), at(4, 7));
    expect(won.line).toEqual([...row, ...column, at(4, 7)].sort((a, b) => a - b));
  });

  it("is a draw when the board fills with no line", () => {
    const cells = Array.from({ length: 225 }, (_, cell) => blocked(cell));
    for (let cell = 0; cell < 225; cell++) expect(winningCells(cells, cell)).toBeNull();
    const last = cells[224] as number;
    const state: GomokuState = {
      ...fresh(last === 1 ? "p1" : "p2"),
      cells: cells.map((mark, cell) => (cell === 224 ? 0 : mark)),
      moves: 224,
    };
    const full = put(state, 224);
    expect(full).toMatchObject({ winner: "draw", turn: null, line: null, moves: 225 });
    expect(core.outcome(full)).toEqual({ winner: "draw" });
  });

  it("shows the whole board to either seat, with exactly these keys", () => {
    const state = play([at(7, 7), at(8, 8)]);
    for (const seat of ["p1", "p2"] as const) {
      const view = core.view(state, seat);
      expect(Object.keys(view)).toEqual([
        "you",
        "cells",
        "turn",
        "moves",
        "last",
        "line",
        "winner",
      ]);
      expect(view).toEqual({ you: seat, ...state });
    }
  });

  it("ends 200 random games, keeping one stone for every move", () => {
    let draws = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      let state = fresh(seed % 2 ? "p1" : "p2", seed);
      while (!core.outcome(state)) {
        const seat = state.turn as Seat;
        const legal = core.legalActions?.(state, seat) ?? [];
        expect(legal).toHaveLength(225 - state.moves);
        const action = rng.pick(legal);
        expect(core.isLegal(state, seat, action)).toBe(true);
        expect(JSON.stringify(action)).toBe(`{"cell":${action.cell}}`);
        state = put(state, action.cell);
        expect(state.cells.filter(Boolean)).toHaveLength(state.moves);
        const ones = state.cells.filter((mark) => mark === 1).length;
        expect(Math.abs(state.moves - 2 * ones)).toBeLessThanOrEqual(1);
      }
      if (state.winner === "draw") draws++;
    }
    expect(draws).toBeLessThan(200);
  });
});
