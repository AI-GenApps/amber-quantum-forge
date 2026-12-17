import { describe, expect, it } from "vitest";
import { emptiesOf, evaluateReversi, ORDER, squareWeight, TERMINAL } from "./evaluate";
import { fresh, fromRows, makeRng, randomPosition } from "./helpers.testkit";
import { core, REVERSI_LEVELS, reversiBot } from "./index";
import { place, type ReversiState } from "./rules";

const LEVELS = [1, 2, 3] as const;
const viewOf = (state: ReturnType<typeof fresh>) => core.view(state, state.turn);

describe("90 reversi: bot legality", () => {
  it.each(LEVELS)("level %s only picks legal squares from the opening to the end", (level) => {
    for (let seed = 1; seed <= 14; seed += 1) {
      const state = randomPosition(seed, (seed % 7) * 9);
      if (core.outcome(state) !== null) continue;
      const action = reversiBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("plays the only legal square at once, and also while a pass follows", () => {
    const state = fromRows(
      [
        "........",
        "........",
        "........",
        ".xoo....",
        "........",
        "........",
        "........",
        "...o....",
      ],
      "p1",
    );
    const action = reversiBot.pick(viewOf(state), makeRng(1), 3);
    expect(core.isLegal(state, "p1", action)).toBe(true);
  });

  it("throws a clear message when asked in a finished position", () => {
    let state = randomPosition(3, 200);
    expect(core.outcome(state)).not.toBeNull();
    expect(() => reversiBot.pick(viewOf(state), makeRng(1), 2)).toThrow(/no legal square/);
    state = fresh();
    expect(() => reversiBot.pick({ ...viewOf(state), legal: [] }, makeRng(1), 2)).toThrow(
      /no legal square/,
    );
  });
});

/** Exact final disc margin for seat 1 with best play by both seats (tiny endgames only). */
const margin = (state: ReversiState): number => {
  if (state.winner !== null) return state.counts.p1 - state.counts.p2;
  const values = state.legal.map((cell) => margin(place(state, state.turn, { cell })));
  return state.turn === "p1" ? Math.max(...values) : Math.min(...values);
};

describe("90 reversi: bot behaviour", () => {
  const MOST_FLIPS = [
    "........",
    "........",
    "........",
    "xooo....",
    "........",
    "........",
    "xo......",
    "........",
  ];
  const CORNER = [
    "........",
    ".o......",
    "..x.....",
    "........",
    "........",
    "xoo.....",
    "........",
    "........",
  ];
  const count = (state: ReversiState, level: 1 | 2 | 3, cell: number, trials: number): number => {
    let hits = 0;
    for (let seed = 1; seed <= trials; seed += 1) {
      if (reversiBot.pick(viewOf(state), makeRng(seed), level).cell === cell) hits += 1;
    }
    return hits;
  };

  it("easy plays greedy: the move with most flips about nine times in ten", () => {
    const state = fromRows(MOST_FLIPS, "p1");
    expect(state.legal).toEqual([28, 50]);
    const hits = count(state, 1, 28, 400);
    expect(hits).toBeGreaterThan(300);
    expect(hits).toBeLessThan(400);
  });

  it("easy prefers a corner to a bigger flip, and medium and hard take it too", () => {
    const state = fromRows(CORNER, "p1");
    expect(state.legal).toEqual([0, 43]);
    expect(count(state, 1, 0, 200)).toBeGreaterThan(140);
    expect(count(state, 2, 0, 50)).toBeGreaterThan(40);
    expect(count(state, 3, 0, 20)).toBe(20);
  });

  it("hard plays the exact best move once eight or fewer squares are empty", () => {
    let checked = 0;
    for (let seed = 1; seed <= 60 && checked < 8; seed += 1) {
      const state = randomPosition(seed, 54 + (seed % 3));
      if (core.outcome(state) !== null || emptiesOf(state) > 6) continue;
      checked += 1;
      const pick = reversiBot.pick(viewOf(state), makeRng(seed), 3);
      expect(margin(place(state, state.turn, pick))).toBe(margin(state));
    }
    expect(checked).toBeGreaterThanOrEqual(4);
  });

  it("searches deeper at higher levels and never blunders at hard", () => {
    expect(REVERSI_LEVELS[1].depth).toBeLessThan(REVERSI_LEVELS[2].depth);
    expect(REVERSI_LEVELS[2].depth).toBeLessThan(REVERSI_LEVELS[3].depth);
    expect(REVERSI_LEVELS[3].blunder).toBe(0);
  });
});

describe("90 reversi: determinism and evaluation", () => {
  it.each(LEVELS)("level %s gives the same pick for the same position and seed", (level) => {
    const view = viewOf(randomPosition(5, 20));
    const first = reversiBot.pick(view, makeRng(9), level);
    expect(reversiBot.pick(view, makeRng(9), level)).toEqual(first);
  });

  it("values corners high and the squares beside an empty corner low", () => {
    expect(squareWeight(0, () => true)).toBe(100);
    expect(squareWeight(9, () => true)).toBe(-50);
    expect(squareWeight(1, () => true)).toBe(-20);
    expect(squareWeight(9, () => false)).toBe(0);
    expect(squareWeight(1, () => false)).toBe(8);
    expect(squareWeight(27, () => true)).toBe(0);
    expect(ORDER[0]).toBe(100);
    expect(ORDER).toHaveLength(64);
  });

  it("is zero-sum between the seats and uses the exact difference near the end", () => {
    const state = randomPosition(4, 12);
    expect(evaluateReversi(state, "p1")).toBe(-evaluateReversi(state, "p2"));
    expect(Math.abs(evaluateReversi(state, "p1"))).toBeLessThan(TERMINAL);
    const late = randomPosition(11, 56);
    expect(emptiesOf(late)).toBeLessThanOrEqual(10);
    expect(evaluateReversi(late, "p1")).toBe((late.counts.p1 - late.counts.p2) * 100);
  });
});
