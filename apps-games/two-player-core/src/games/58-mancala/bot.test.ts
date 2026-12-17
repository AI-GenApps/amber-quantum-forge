import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { biggestThreat } from "./evaluate";
import { fresh, move, position } from "./helpers.testkit";
import { core, evaluateMancala, MANCALA_LEVELS, mancalaModel } from "./index";
import type { MancalaAction } from "./rules";

const { createRng } = await import("@web-games/kit");

const pick = (state: ReturnType<typeof fresh>, level: BotLevel, seed = 1): MancalaAction => {
  const action = core.bot?.pick(core.view(state, state.turn), createRng(seed), level);
  if (!action) throw new Error("the bot returned no action");
  return action;
};

describe("58 mancala: bot", () => {
  it("only picks legal pits at every level on positions of mixed random and bot play", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= (level === 3 ? 3 : 30); seed += 1) {
        const rng = createRng(seed * 13 + level);
        let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
        while (core.outcome(state) === null) {
          const action = pick(state, level, seed + state.stores.p1 + state.stores.p2);
          expect(core.isLegal(state, state.turn, action)).toBe(true);
          const legal = core.legalActions?.(state, state.turn) ?? [];
          state = move(state, rng.chance(0.5) ? action.pit : rng.pick(legal).pit);
        }
      }
    }
  });

  it("reads only its own view", () => {
    const state = move(fresh(), 1);
    expect(core.view(state, "p2").you).toBe("p2");
    expect(pick(state, 2).pit).toBeGreaterThanOrEqual(0);
  });

  it("throws a clear error when it is asked to move with no pit left", () => {
    const done = move(position([0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 1]), 5);
    expect(() => core.bot?.pick(core.view(done, "p1"), createRng(1), 1)).toThrow(/no pit to play/);
    expect(() => core.bot?.pick(core.view(done, "p1"), createRng(1), 3)).toThrow(/no pit to play/);
  });

  it("easy takes an extra turn first, then a capture, when it does not play at random", () => {
    // pit 5 ends in the store; pit 0 would capture; pit 5 must win the preference.
    const state = position([1, 0, 0, 0, 0, 1], [4, 4, 4, 4, 4, 5]);
    let extra = 0;
    for (let seed = 1; seed <= 60; seed += 1) if (pick(state, 1, seed).pit === 5) extra += 1;
    expect(extra).toBeGreaterThan(35);
    // without an extra turn available a capture is preferred
    const capture = position([1, 0, 0, 0, 0, 3], [4, 4, 4, 4, 5, 4]);
    let took = 0;
    for (let seed = 1; seed <= 60; seed += 1) if (pick(capture, 1, seed).pit === 0) took += 1;
    expect(took).toBeGreaterThan(35);
  });

  it("medium and hard find the extra turn and the capture that wins stones", () => {
    const state = position([0, 0, 0, 0, 2, 1], [4, 4, 4, 4, 4, 4]);
    for (const level of [2, 3] as const) {
      let again = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        if (move(state, pick(state, level, seed).pit).turn === "p1") again += 1;
      }
      expect(again).toBeGreaterThan(level === 3 ? 19 : 14);
    }
    const take = position([1, 0, 0, 0, 0, 2], [0, 0, 0, 0, 9, 0], "p1", { p1: 0, p2: 12 });
    expect(pick(take, 3).pit).toBe(0);
  });

  it("hard moves a stocked pit out of reach of a capture", () => {
    // p2's pit 0 holds one stone and pit 1 is empty, so it would capture p1's nine stones in pit 4.
    let state = position([0, 0, 0, 0, 9, 1], [1, 0, 0, 0, 0, 4], "p1");
    while (state.turn === "p1" && core.outcome(state) === null) {
      state = move(state, pick(state, 3).pit);
    }
    const replies = core.legalActions?.(state, "p2") ?? [];
    const worst = Math.max(...replies.map((reply) => move(state, reply.pit).stores.p2));
    expect(worst).toBeLessThan(9);
  });

  it("is deterministic for the same view, level and seed, and varies ties across seeds", () => {
    const state = fresh();
    for (const level of BOT_LEVELS) expect(pick(state, level, 5)).toEqual(pick(state, level, 5));
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) seen.add(pick(state, 1, seed).pit);
    expect(seen.size).toBeGreaterThan(1);
  });

  it("uses the documented depths and a model that lists moves that score first", () => {
    expect(MANCALA_LEVELS[1].depth).toBe(1);
    expect(MANCALA_LEVELS[2]).toEqual({ depth: 4, blunder: 0.1 });
    expect(MANCALA_LEVELS[3]).toEqual({ depth: 10, blunder: 0 });
    const view = core.view(position([0, 0, 3, 0, 0, 1], [4, 4, 4, 4, 4, 4]), "p1");
    expect(mancalaModel.actions(view)[0]).toEqual({ pit: 5 });
    expect(mancalaModel.terminal(view, "p1")).toBeNull();
  });
});

describe("58 mancala: evaluation", () => {
  it("is zero for the opening position and rewards stores and the row", () => {
    const start = fresh();
    expect(evaluateMancala(start, "p1")).toBe(0);
    const ahead = position([4, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4], "p1", { p1: 3, p2: 0 });
    expect(evaluateMancala(ahead, "p1")).toBeGreaterThan(0);
    expect(evaluateMancala(ahead, "p2")).toBeLessThan(0);
  });

  it("measures the biggest capture the attacker could make", () => {
    const state = position([0, 0, 0, 0, 9, 1], [1, 0, 0, 0, 0, 4]);
    expect(biggestThreat(state, "p1", "p2")).toBe(9);
    expect(biggestThreat(state, "p2", "p1")).toBe(0);
    expect(evaluateMancala(state, "p1")).toBeLessThan(evaluateMancala(state, "p2"));
  });
});
