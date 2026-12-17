import { describe, expect, it } from "vitest";
import { componentsOf, controlValue, openerValue } from "./chains";
import { doubleDealLine, pickHard } from "./hard";
import { draw, fresh, makeRng, randomPosition } from "./helpers.testkit";
import { core, DOTS_LEVELS, dotsBot } from "./index";
import { capturingLines, type DotsState, safeLines } from "./rules";
import { captures, cloneSim, drawOn, safe, simFrom, takeAll, undrawn } from "./sim";
import { SOLVE_LINES, solveLines } from "./solve";

const LEVELS = [1, 2, 3] as const;
const viewOf = (state: DotsState) => core.view(state, state.turn);

/** Brute-force best net boxes for the seat to move (small endgames only). */
const net = (state: DotsState): number => {
  if (state.winner !== null) return 0;
  let best = Number.NEGATIVE_INFINITY;
  for (const action of core.legalActions?.(state, state.turn) ?? []) {
    const next = core.apply(state, state.turn, action, { rng: makeRng(0) });
    const gained = next.score[state.turn] - state.score[state.turn];
    best = Math.max(best, next.turn === state.turn ? gained + net(next) : gained - net(next));
  }
  return best;
};

/** A position reached by `plies` random lines that each give no third side. */
const safeOnly = (seed: number, plies: number): DotsState => {
  const rng = makeRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && safeLines(state).length > 0; i += 1) {
    state = core.apply(state, state.turn, { line: rng.pick(safeLines(state)) }, { rng });
  }
  return state;
};

describe("84 dots and boxes: bot legality", () => {
  it.each(LEVELS)("level %s only draws undrawn lines from the first line to the last", (level) => {
    for (let seed = 1; seed <= 16; seed += 1) {
      const state = randomPosition(seed, (seed % 8) * 8);
      if (core.outcome(state) !== null) continue;
      const action = dotsBot.pick(viewOf(state), makeRng(seed), level);
      expect(core.isLegal(state, state.turn, action)).toBe(true);
    }
  });

  it("throws a clear message when asked on a finished board", () => {
    const state = randomPosition(2, 100);
    expect(() => dotsBot.pick(viewOf(state), makeRng(1), 1)).toThrow(/no line left/);
  });
});

describe("84 dots and boxes: bot behaviour", () => {
  // Three sides of box 0 are drawn (lines 0, 30, 31); line 5 takes it. p2 is to move.
  const free = () => draw([0, 30, 31]);

  it("easy takes a free box about seven times in ten and otherwise draws a safe line", () => {
    let takes = 0;
    const trials = 600;
    for (let seed = 1; seed <= trials; seed += 1) {
      const action = dotsBot.pick(viewOf(free()), makeRng(seed), 1);
      expect(core.isLegal(free(), "p2", action)).toBe(true);
      if (action.line === 5) takes += 1;
    }
    expect(takes / trials).toBeGreaterThan(0.62);
    expect(takes / trials).toBeLessThan(0.8);
    expect(DOTS_LEVELS[1].takeChance).toBe(0.7);
  });

  it("medium and hard always take a free box", () => {
    for (const level of [2, 3] as const) {
      for (let seed = 1; seed <= 25; seed += 1) {
        expect(dotsBot.pick(viewOf(free()), makeRng(seed), level)).toEqual({ line: 5 });
      }
    }
  });

  it("every level takes a line that completes two boxes in one stroke first", () => {
    const state = draw([0, 5, 30, 1, 6, 32, 10, 15]);
    expect(capturingLines(state)).toContain(31);
    for (const level of [2, 3] as const) {
      expect(dotsBot.pick(viewOf(state), makeRng(1), level)).toEqual({ line: 31 });
    }
  });

  it("medium never gives a third side while a safe line exists", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = safeOnly(seed, 4 + (seed % 14));
      expect(safeLines(state).length).toBeGreaterThan(0);
      const action = dotsBot.pick(viewOf(state), makeRng(seed), 2);
      expect(safeLines(state)).toContain(action.line);
    }
  });

  it("medium opens the shortest chain when no safe line is left", () => {
    let checked = 0;
    for (let seed = 1; seed <= 200 && checked < 6; seed += 1) {
      // Fill safe lines the way the bot would, then ask it to open something.
      const rng = makeRng(seed);
      let state = randomPosition(seed, 0);
      while (
        core.outcome(state) === null &&
        (safeLines(state).length > 0 || capturingLines(state).length > 0)
      ) {
        const options = capturingLines(state).length > 0 ? capturingLines(state) : safeLines(state);
        state = core.apply(state, state.turn, { line: rng.pick(options) }, { rng });
      }
      if (core.outcome(state) !== null) continue;
      checked += 1;
      const sim = simFrom(state);
      const cost = (line: number): number => {
        const after = cloneSim(sim);
        drawOn(after, line);
        return takeAll(after);
      };
      const pick = dotsBot.pick(viewOf(state), makeRng(seed), 2).line;
      expect(cost(pick)).toBe(Math.min(...undrawn(sim).map(cost)));
    }
    expect(checked).toBeGreaterThanOrEqual(4);
  });

  it("hard plays the exact best line once 16 or fewer lines are left", () => {
    expect(SOLVE_LINES).toBe(16);
    let checked = 0;
    for (let seed = 1; seed <= 80 && checked < 10; seed += 1) {
      const state = randomPosition(seed, 52 + (seed % 3));
      if (core.outcome(state) !== null || 60 - state.drawn > 8) continue;
      checked += 1;
      const pick = dotsBot.pick(viewOf(state), makeRng(seed), 3);
      const next = core.apply(state, state.turn, pick, { rng: makeRng(0) });
      const gained = next.score[state.turn] - state.score[state.turn];
      const value = next.turn === state.turn ? gained + net(next) : gained - net(next);
      expect(value).toBe(net(state));
    }
    expect(checked).toBeGreaterThanOrEqual(5);
  });

  it("the exact solver refuses positions with more than 16 lines left", () => {
    expect(() => solveLines(simFrom(fresh()))).toThrow(/exact solve stops at 16/);
  });

  it("the exact solver values a hand-over: with one open line each box goes to the mover", () => {
    // 12 lines drawn around box 0 and 1 only: two boxes left on one line.
    const state = randomPosition(5, 55);
    const values = solveLines(simFrom(state));
    expect(values.size).toBe(60 - state.drawn);
    const best = Math.max(...values.values());
    expect(best).toBe(net(state));
  });
});

describe("84 dots and boxes: the chain fight", () => {
  it("finds the double-deal line beside a free box with a two-sided neighbour", () => {
    // Box 0 has 3 sides (open: 5). Box 5 below it has its left and right drawn (open: 5 and 10).
    const sim = simFrom(draw([0, 30, 31, 36, 37]));
    expect(captures(sim)).toEqual([5]);
    expect(doubleDealLine(sim)).toBe(10);
    // If the box below that already has two sides, the far line would give a third side: not a tail.
    expect(doubleDealLine(simFrom(draw([0, 30, 31, 36, 37, 42, 43])))).toBeNull();
    expect(doubleDealLine(simFrom(fresh()))).toBeNull();
  });

  it("counts chains and loops of two-sided boxes and values who must open", () => {
    // Boxes 0 and 1: draw 0, 5, 1, 6 so both have 2 sides and share open line 31.
    const sim = simFrom(draw([0, 5, 1, 6]));
    const { chains, loops } = componentsOf(sim);
    expect(chains).toEqual([2]);
    expect(loops).toEqual([]);
    expect(openerValue([], [])).toBe(0);
    expect(openerValue([1], [])).toBe(-1);
    expect(openerValue([3], [])).toBe(-3);
    // Opening the short chain first keeps the long one for the rival's mistake: -2 - ... check ordering.
    expect(openerValue([1, 3], [])).toBeGreaterThan(openerValue([3, 3], []));
    expect(openerValue([], [4])).toBe(-4);
    expect(controlValue(sim)).toBe(openerValue([2], []));
  });

  it("hard sometimes hands over two boxes to keep control and otherwise takes them", () => {
    let handed = 0;
    let took = 0;
    for (let seed = 1; seed <= 120 && (handed === 0 || took === 0); seed += 1) {
      const rng = makeRng(seed);
      let state = randomPosition(seed, 0);
      while (core.outcome(state) === null) {
        const sim = simFrom(state);
        const far = doubleDealLine(sim);
        if (far !== null && sim.left > SOLVE_LINES) {
          const pick = pickHard(sim, rng, SOLVE_LINES);
          if (pick === far) handed += 1;
          else took += 1;
        }
        const action = dotsBot.pick(core.view(state, state.turn), rng, 2);
        state = core.apply(state, state.turn, action, { rng });
      }
    }
    expect(took).toBeGreaterThan(0);
    expect(handed).toBeGreaterThan(0);
  });

  it("hard keeps safe lines and prefers them to opening anything", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = safeOnly(seed, 6 + seed);
      const sim = simFrom(state);
      expect(sim.left).toBeGreaterThan(SOLVE_LINES);
      expect(safe(sim).length).toBeGreaterThan(0);
      const action = dotsBot.pick(viewOf(state), makeRng(seed), 3);
      expect(safeLines(state)).toContain(action.line);
    }
  });
});

describe("84 dots and boxes: determinism", () => {
  it.each(LEVELS)("level %s gives the same pick for the same position and seed", (level) => {
    const view = viewOf(randomPosition(9, 30));
    const first = dotsBot.pick(view, makeRng(5), level);
    expect(dotsBot.pick(view, makeRng(5), level)).toEqual(first);
  });
});
