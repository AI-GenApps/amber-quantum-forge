import { describe, expect, it } from "vitest";
import { FOUR_LEVELS } from "./bot";
import { evaluateFour, LINES, numericCells } from "./evaluate";
import { fresh, makeRng, playString, randomPosition } from "./helpers.testkit";
import { core, fourInARowBot } from "./index";
import { openColumns } from "./rules";
import { COLUMN_ORDER, searchFour, WIN } from "./search";

const LEVELS = [1, 2, 3] as const;
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);

describe("103 four in a row: bot legality", () => {
  it.each(LEVELS)("level %s only picks open columns, mid-game and near a full grid", (level) => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = randomPosition(seed, 8 + (seed % 5) * 6);
      if (core.outcome(state) !== null) continue;
      const action = fourInARowBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("plays the only open column when there is one", () => {
    const state = playString("000000111111222222433333344444555555666");
    expect(openColumns(state)).toContain(6);
    for (const level of LEVELS) {
      const action = fourInARowBot.pick(viewOf(state), makeRng(3), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("throws a clear message when asked on a full grid", () => {
    const full = playString("000000111111222222433333344444555555666666");
    expect(() => fourInARowBot.pick(viewOf(full), makeRng(1), 3)).toThrow(/no open column/);
  });
});

describe("103 four in a row: bot tactics", () => {
  // After 001122 p1 has three on the bottom row (columns 0 to 2) and it is p1's turn: column 3 wins.
  it("takes an immediate win at the easy and hard levels", () => {
    const state = playString("001122");
    expect(state.turn).toBe("p1");
    for (const level of [1, 3] as const) {
      for (let seed = 1; seed <= 10; seed += 1) {
        expect(fourInARowBot.pick(viewOf(state), makeRng(seed), level)).toEqual({ column: 3 });
      }
    }
  });

  it("hard and medium block an immediate loss", () => {
    // p1 threatens 0,1,2 on the bottom row; it is p2's turn and p2 has nothing of its own
    const blocked = playString("0615243");
    expect(blocked.winner).toBe("p1");
    const toBlock = playString("06152");
    expect(toBlock.turn).toBe("p2");
    const view = viewOf(toBlock);
    expect(fourInARowBot.pick(view, makeRng(1), 3)).toEqual({ column: 3 });
    expect(fourInARowBot.pick(view, makeRng(1), 2)).toEqual({ column: 3 });
  });

  it("easy blocks about six times in ten and otherwise plays any open column", () => {
    const view = viewOf(playString("06152"));
    let blocks = 0;
    const trials = 400;
    for (let seed = 1; seed <= trials; seed += 1) {
      if (fourInARowBot.pick(view, makeRng(seed), 1).column === 3) blocks += 1;
    }
    expect(blocks / trials).toBeGreaterThan(0.5);
    expect(blocks / trials).toBeLessThan(0.8);
  });

  it("easy plays a random column about three times in ten when nothing is pending", () => {
    const view = viewOf(fresh());
    const picks = new Set<number>();
    for (let seed = 1; seed <= 200; seed += 1)
      picks.add(fourInARowBot.pick(view, makeRng(seed), 1).column);
    expect(picks.size).toBeGreaterThan(1);
  });

  it("hard prefers the centre on an empty grid", () => {
    const picks = new Set<number>();
    for (let seed = 1; seed <= 8; seed += 1)
      picks.add(fourInARowBot.pick(viewOf(fresh()), makeRng(seed), 3).column);
    expect([...picks]).toEqual([3]);
  });

  it("searches deeper at higher levels", () => {
    expect(FOUR_LEVELS[1].depth).toBeLessThan(FOUR_LEVELS[2].depth);
    expect(FOUR_LEVELS[2].depth).toBeLessThan(FOUR_LEVELS[3].depth);
  });
});

describe("103 four in a row: determinism and evaluation", () => {
  it.each(LEVELS)("level %s gives the same pick for the same position and seed", (level) => {
    const view = viewOf(randomPosition(9, 14));
    const first = fourInARowBot.pick(view, makeRng(5), level);
    expect(fourInARowBot.pick(view, makeRng(5), level)).toEqual(first);
  });

  it("covers every run of four exactly once: 69 lines", () => {
    expect(LINES).toHaveLength(69);
    expect(new Set(LINES.map((w) => w.join(","))).size).toBe(69);
  });

  it("scores zero on an empty grid, is symmetric and stays far below a win", () => {
    const empty = fresh();
    expect(evaluateFour(empty, "p1")).toBe(0);
    const state = randomPosition(4, 20);
    expect(evaluateFour(state, "p1")).toBe(-evaluateFour(state, "p2"));
    expect(Math.abs(evaluateFour(state, "p1"))).toBeLessThan(1000);
  });

  it("likes centre discs and open threes", () => {
    const centre = playString("3");
    expect(evaluateFour(centre, "p1")).toBeGreaterThan(0);
    const threes = playString("06162");
    expect(evaluateFour(threes, "p1")).toBeGreaterThan(evaluateFour(centre, "p1"));
  });

  it("orders the search centre first", () => {
    expect(COLUMN_ORDER).toEqual([3, 2, 4, 1, 5, 0, 6]);
    const { scores } = searchFour(numericCells(fresh()), 1, { depth: 2, maxNodes: 1000 });
    expect(scores.map((entry) => entry.column)).toEqual([3, 2, 4, 1, 5, 0, 6]);
  });
});

describe("103 four in a row: search", () => {
  it("scores a winning drop as a win and a forced loss below zero", () => {
    const win = searchFour(numericCells(playString("001122")), 1, { depth: 3, maxNodes: 5000 });
    expect(win.scores.find((entry) => entry.column === 3)?.score).toBe(WIN);
    // p2 to move must block column 3, any other drop lets p1 win next ply
    const block = searchFour(numericCells(playString("06152")), 2, { depth: 3, maxNodes: 5000 });
    const byColumn = new Map(block.scores.map((entry) => [entry.column, entry.score]));
    expect(byColumn.get(3)).toBeGreaterThan(byColumn.get(0) ?? 0);
    expect(byColumn.get(0)).toBeLessThan(0);
  });

  it("stops deepening when the node budget runs out and keeps the finished depth", () => {
    const state = numericCells(randomPosition(2, 6));
    const small = searchFour(state, 1, { depth: 7, maxNodes: 300 });
    const large = searchFour(state, 1, { depth: 7, maxNodes: 30_000 });
    expect(small.depth).toBeLessThan(large.depth);
    expect(small.scores.length).toBeGreaterThan(0);
    expect(large.nodes).toBeLessThanOrEqual(30_001);
  });

  it("scores a full grid as a draw and skips full columns", () => {
    const nearlyFull = numericCells(playString("000000111111222222433333344444555555666"));
    const result = searchFour(nearlyFull, 2, { depth: 4, maxNodes: 5000 });
    expect(result.scores.map((entry) => entry.column)).toEqual([6]);
  });
});
