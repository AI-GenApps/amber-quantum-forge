import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { gomokuBot } from "./bot";
import { at, fresh, makeRng, pick, play, position } from "./helpers.testkit";
import { core } from "./index";
import { Position, search, WINDOWS } from "./search";
import type { GomokuState } from "./types";

const LEVELS: readonly BotLevel[] = [1, 2, 3];
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

/** A position from the middle of a game between medium bots. */
function middle(seed: number, plies: number) {
  let state = fresh(seed % 2 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && !state.winner; i++)
    state = core.apply(
      state,
      state.turn as Seat,
      { cell: pick(state, 2, seed * 100 + i) },
      { rng: makeRng(0) },
    );
  return state;
}

const row = (y: number, ...xs: number[]) => xs.map((x) => at(x, y));

describe("124 gomoku: bot", () => {
  it("knows the 572 lines of five", () => {
    expect(WINDOWS).toHaveLength(572);
    for (const five of WINDOWS) expect(new Set(five).size).toBe(5);
  });

  it("opens in the centre", () => {
    for (const level of LEVELS) expect(pick(fresh(), level)).toBe(at(7, 7));
  });

  it("takes a win at every level, before it blocks", () => {
    const state = position(row(3, 2, 3, 4, 5), row(9, 2, 3, 4, 5));
    for (const level of LEVELS)
      for (const seed of SEEDS) expect([at(1, 3), at(6, 3)]).toContain(pick(state, level, seed));
  });

  it("always blocks a five at medium and hard, and about six times in ten at easy", () => {
    const state = position([...row(3, 6, 7), at(1, 9)], row(9, 2, 3, 4, 5));
    for (const level of [2, 3] as const)
      for (const seed of SEEDS) expect(pick(state, level, seed)).toBe(at(6, 9));
    const blocks = Array.from({ length: 500 }, (_, i) => pick(state, 1, i + 1)).filter(
      (cell) => cell === at(6, 9),
    ).length;
    // Six in ten at once, and now and then as one of the eight best points.
    expect(blocks).toBeGreaterThan(300);
    expect(blocks).toBeLessThan(370);
  });

  it("at hard, stops an open three from becoming an open four", () => {
    const state = position([at(2, 2), at(12, 12)], row(8, 6, 7, 8));
    for (const seed of SEEDS) expect([at(5, 8), at(9, 8)]).toContain(pick(state, 3, seed));
  });

  it("at hard, makes an open four from its own open three", () => {
    const state = position(row(8, 6, 7, 8), [at(2, 2), at(12, 12), at(2, 12)]);
    for (const seed of SEEDS) expect([at(5, 8), at(9, 8)]).toContain(pick(state, 3, seed));
  });

  it("plays only free points, whatever the position", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = middle(seed, 4 + seed);
      if (state.winner) continue;
      for (const level of LEVELS) expect(state.cells[pick(state, level)]).toBe(0);
    }
  });

  it("reads only the view: same view and seed, same point, and the view is left alone", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = middle(seed, 6 + seed);
      if (state.winner) continue;
      const view = core.view(state, state.turn as Seat);
      for (const level of LEVELS) {
        const copy = JSON.parse(JSON.stringify(view)) as typeof view;
        const first = gomokuBot.pick(view, makeRng(seed), level);
        expect(gomokuBot.pick(copy, makeRng(seed), level)).toEqual(first);
        expect(view).toEqual(copy);
      }
    }
  });

  it("stops searching at its position budget and still answers", () => {
    const state = middle(3, 12);
    const board = new Position(state.cells);
    const cell = search(board, 1, makeRng(1), 5);
    expect(board.cells).toEqual(state.cells);
    expect(state.cells[cell]).toBe(0);
  });

  it("answers quickly at hard: under 50 ms on average", () => {
    const states: GomokuState[] = [];
    for (let seed = 1; seed <= 30; seed++) states.push(middle(seed, 6 + (seed % 10) * 3));
    const open = states.filter((state) => !state.winner);
    expect(open.length).toBeGreaterThan(20);
    // The best of three rounds, so a busy machine does not count against the bot.
    const rounds = [0, 1, 2].map(() => {
      const start = performance.now();
      for (const state of open) pick(state, 3);
      return (performance.now() - start) / open.length;
    });
    expect(Math.min(...rounds)).toBeLessThan(50);
  });

  it("refuses a finished game", () => {
    const won = play([0, 20, 1, 40, 2, 60, 3, 80, 4]);
    expect(() => gomokuBot.pick(core.view(won, "p1"), makeRng(1), 3)).toThrow("over");
  });
});
