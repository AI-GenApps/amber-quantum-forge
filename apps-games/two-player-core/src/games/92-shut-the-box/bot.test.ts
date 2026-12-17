import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { fresh, makeRng, rolled } from "./helpers.testkit";
import {
  beatChances,
  core,
  expectedScores,
  matchingSets,
  ROLL_CHANCE,
  type ShutAction,
  type ShutState,
  shutBot,
  sumOf,
} from "./index";
import { maskAfter } from "./solver";
import { openMask } from "./tiles";

const pick = (state: ShutState, level: 1 | 2 | 3, seed: number): ShutAction | null =>
  shutBot.pick(core.view(state, state.turn), makeRng(seed), level);

const tilesOf = (action: ShutAction | null): number[] => {
  if (action?.type !== "shut") throw new Error("expected a shut");
  return [...action.tiles];
};

describe("92 shut the box: bot legality", () => {
  it.each(BOT_LEVELS)("level %s only submits legal actions through a whole round", (level) => {
    const rng = makeRng(level);
    for (let game = 0; game < 30; game += 1) {
      let state = fresh(game % 2 === 0 ? "p1" : "p2", game);
      let guard = 0;
      while (core.outcome(state) === null && guard < 400) {
        const seat = state.turn;
        const action = shutBot.pick(core.view(state, seat), rng, level);
        expect(action).not.toBeNull();
        expect(core.isLegal(state, seat, action as ShutAction)).toBe(true);
        state = core.apply(state, seat, action as ShutAction, { rng });
        guard += 1;
      }
      expect(core.outcome(state)).not.toBeNull();
    }
  });

  it("does nothing when it is not its turn or the round is over", () => {
    const state = fresh("p1");
    expect(shutBot.pick(core.view(state, "p2"), makeRng(1), 3)).toBeNull();
    const done = { ...state, phase: "done" as const, winner: "p1" as const };
    expect(shutBot.pick(core.view(done, "p1"), makeRng(1), 2)).toBeNull();
  });

  it("rolls when a roll is due", () => {
    for (const level of BOT_LEVELS) expect(pick(fresh("p2"), level, 1)).toEqual({ type: "roll" });
  });

  it("throws a clear error rather than guessing when no set matches", () => {
    const stuck = rolled(fresh(), [6, 6], [1, 2]);
    expect(() => pick(stuck, 2, 1)).toThrow(/no set matches/);
  });
});

describe("92 shut the box: bot choices", () => {
  const state = rolled(fresh(), [4, 5]); // 9: 9, 1+8, 2+7, 3+6, 4+5, 1+2+6, 1+3+5, 2+3+4

  it("easy plays any matching set, favouring the smallest half of the time", () => {
    const seen = new Set<string>();
    let fewest = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const tiles = tilesOf(pick(state, 1, seed));
      seen.add(tiles.join("+"));
      if (tiles.length === 1) fewest += 1;
    }
    expect(seen.size).toBeGreaterThan(4);
    expect(fewest).toBeGreaterThan(60);
    expect(fewest).toBeLessThan(240);
  });

  it("medium shuts the set with the highest tile, fewest tiles first, with a few random sets", () => {
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 400; seed += 1) {
      const key = tilesOf(pick(state, 2, seed)).join("+");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.get("9") ?? 0).toBeGreaterThan(330);
    expect(counts.size).toBeGreaterThan(1);
    const noRandom = rolled(fresh(), [2, 3], [1, 2, 3, 4, 5]); // 5: 5, 1+4, 2+3
    let nines = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      if (tilesOf(pick(noRandom, 2, seed)).join("+") === "5") nines += 1;
    }
    expect(nines).toBeGreaterThan(80);
  });

  it("medium prefers fewer tiles when the highest tile is the same", () => {
    const tie = rolled(fresh(), [3, 4], [1, 2, 4, 7]); // 7: 7, 1+2+4
    let single = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      if (tilesOf(pick(tie, 2, seed)).join("+") === "7") single += 1;
    }
    expect(single).toBeGreaterThan(80);
    const same = rolled(fresh(), [3, 4], [3, 4, 1, 6]); // 7: 1+6, 3+4 ; highest 6 wins
    expect(tilesOf(pick(same, 2, 99)).length).toBe(2);
  });

  it("hard is deterministic: the same position always gives the same set", () => {
    const first = tilesOf(pick(state, 3, 1));
    for (let seed = 2; seed < 30; seed += 1) expect(tilesOf(pick(state, 3, seed))).toEqual(first);
  });

  it("hard picks the set with the lowest expected score as the first seat", () => {
    const table = expectedScores();
    const sets = matchingSets(core.view(state, "p1"));
    const open = state.open.p1;
    const best = Math.min(...sets.map((s) => table[maskAfter(open, s)] as number));
    const chosen = tilesOf(pick(state, 3, 1));
    expect(table[maskAfter(open, chosen)]).toBeCloseTo(best, 9);
  });

  it("hard as the second seat maximises the chance to finish below the first score", () => {
    const base = fresh("p1");
    const second: ShutState = {
      ...base,
      turn: "p2",
      phase: "shut",
      dice: [4, 5],
      scores: { p1: 20, p2: null },
      open: { p1: [], p2: [1, 2, 3, 4, 5, 6, 9, 11] },
    };
    const table = beatChances(20);
    const sets = matchingSets(core.view(second, "p2"));
    const best = Math.max(...sets.map((s) => table[maskAfter(second.open.p2, s)] as number));
    const chosen = tilesOf(pick(second, 3, 3));
    expect(table[maskAfter(second.open.p2, chosen)]).toBeCloseTo(best, 12);
  });

  it("hard against a shut box (target 0) still plays the lowest expected score", () => {
    const base = fresh("p1");
    const second: ShutState = {
      ...base,
      turn: "p2",
      phase: "shut",
      dice: [4, 5],
      scores: { p1: 0, p2: null },
      open: { p1: [], p2: [1, 2, 3, 4, 5, 6, 9] },
    };
    const table = expectedScores();
    const sets = matchingSets(core.view(second, "p2"));
    const best = Math.min(...sets.map((s) => table[maskAfter(second.open.p2, s)] as number));
    const chosen = tilesOf(pick(second, 3, 3));
    expect(table[maskAfter(second.open.p2, chosen)]).toBeCloseTo(best, 9);
  });
});

describe("92 shut the box: solver tables", () => {
  it("has the two-dice odds of a fair pair", () => {
    expect(ROLL_CHANCE.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(ROLL_CHANCE[7]).toBeCloseTo(6 / 36, 12);
    expect(ROLL_CHANCE[2]).toBeCloseTo(1 / 36, 12);
    expect(ROLL_CHANCE[1]).toBe(0);
  });

  it("gives a shut box an expected score of 0 and a full rail something between", () => {
    const table = expectedScores();
    expect(table).toHaveLength(4096);
    expect(table[0]).toBe(0);
    const full = table[openMask(Array.from({ length: 12 }, (_, i) => i + 1))] as number;
    expect(full).toBeGreaterThan(5);
    expect(full).toBeLessThan(40);
    expect(table[openMask([12])]).toBeCloseTo(12 * (1 - 1 / 36), 9);
    expect(expectedScores()).toBe(table);
  });

  it("certain to beat a target above the whole rail, never to beat 0", () => {
    const high = beatChances(79);
    expect(high[openMask([1, 2, 3])]).toBe(1);
    const zero = beatChances(0);
    expect(Math.max(...zero)).toBe(0);
    expect(beatChances(79)).toBe(high);
    expect(sumOf([1, 2])).toBe(3);
    const mid = beatChances(10);
    expect(mid[openMask([12])]).toBeCloseTo(1 / 36, 12);
    expect(mid[openMask([1, 2, 3, 4])]).toBeGreaterThan(0);
    expect(mid[openMask([1, 2, 3])]).toBe(1);
  });
});
