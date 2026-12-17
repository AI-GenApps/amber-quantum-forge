import { describe, expect, it } from "vitest";
import { createSpotBot, RECENT, rivalCounts, STREAK, THINK_TICKS } from "./bot";
import { fresh, makeRng, submit, wait } from "./helpers.testkit";
import { core } from "./index";
import type { KickRecord, SpotAction, SpotState, Zone } from "./types";

const LEVELS = [1, 2, 3] as const;
const MIRROR: Record<Zone, Zone> = { L: "R", C: "C", R: "L" };

/** A finished kick, for building a history. `kicker` kicks `kick`; the keeper dives `dive` in their own frame. */
const record = (n: number, kicker: "p1" | "p2", kick: Zone, dive: Zone): KickRecord => ({
  n,
  kicker,
  kick,
  dive,
  diveInKickerFrame: MIRROR[dive],
  result: kick === MIRROR[dive] ? "saved" : "goal",
});

/** A state with the given history, open at kick `n`. */
const withHistory = (history: KickRecord[], n: number): SpotState => ({
  ...fresh(),
  n,
  history,
});

/** Asks seat 2's bot at a level for its lock, many times, with a fresh bot and rng each time. */
const choices = (state: SpotState, level: 1 | 2 | 3, times = 150): SpotAction[] => {
  const out: SpotAction[] = [];
  for (let seed = 1; seed <= times; seed += 1) {
    const bot = createSpotBot();
    const rng = makeRng(seed);
    const view = { ...core.view(state, "p2"), elapsed: 239 };
    const action = bot.pick(view, rng, level);
    if (action) out.push(action);
  }
  return out;
};

const share = (actions: SpotAction[], zone: Zone): number =>
  actions.filter((a) => a.zone === zone).length / actions.length;

describe("38 spot kicks: bot", () => {
  it("is on the core and only acts while the kick is open and it has not locked", () => {
    expect(core.bot).toBeDefined();
    const bot = createSpotBot();
    const rng = makeRng(1);
    const base = { ...core.view(fresh(), "p2"), elapsed: 239 };
    expect(bot.pick({ ...base, phase: "reveal" }, rng, 3)).toBeNull();
    expect(bot.pick({ ...base, phase: "result" }, rng, 3)).toBeNull();
    expect(bot.pick({ ...base, locked: { p1: false, p2: true } }, rng, 3)).toBeNull();
    expect(bot.pick({ ...base, winner: "p1" }, rng, 3)).toBeNull();
    expect(bot.pick(base, rng, 3)).not.toBeNull();
  });

  it.each(LEVELS)("level %s locks inside its think span and only with a legal action", (level) => {
    const [low, high] = THINK_TICKS[level];
    for (let seed = 1; seed <= 20; seed += 1) {
      const bot = createSpotBot();
      const rng = makeRng(seed);
      let state = fresh(seed);
      let lockedAt = -1;
      for (let i = 0; i < 240 && lockedAt < 0; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action !== null) {
          expect(core.isLegal(state, "p2", action)).toBe(true);
          expect(action.type).toBe("dive");
          lockedAt = state.phaseTick;
        }
        state = wait(state, 1);
      }
      expect(lockedAt).toBeGreaterThanOrEqual(low);
      expect(lockedAt).toBeLessThanOrEqual(high);
    }
  });

  it("is slower at easy than at hard", () => {
    const meanLock = (level: 1 | 2 | 3) => {
      let total = 0;
      for (let seed = 1; seed <= 30; seed += 1) {
        const bot = createSpotBot();
        const rng = makeRng(seed);
        for (let t = 0; t < 240; t += 1) {
          if (bot.pick({ ...core.view(fresh(), "p2"), elapsed: t }, rng, level)) {
            total += t;
            break;
          }
        }
      }
      return total / 30;
    };
    expect(meanLock(1)).toBeGreaterThan(meanLock(2));
    expect(meanLock(2)).toBeGreaterThan(meanLock(3));
  });

  it("plays only legal actions for every role over a long shoot-out at every level", () => {
    for (const level of LEVELS) {
      const bot = createSpotBot();
      const rng = makeRng(level);
      let state = fresh(level);
      let locks = 0;
      for (let i = 0; i < 6000 && core.outcome(state) === null; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action !== null) {
          expect(core.isLegal(state, "p2", action)).toBe(true);
          state = submit(state, "p2", action);
          locks += 1;
        }
        // the rival (seat 1) locks a fixed zone at step 200 of every span
        if (state.phase === "commit" && state.phaseTick === 200) {
          const kicks = core.legalActions?.(state, "p1")?.[0];
          if (kicks) state = submit(state, "p1", kicks);
        }
        state = wait(state, 1);
      }
      expect(locks).toBeGreaterThanOrEqual(5);
    }
  });

  it("never reads the rival's open lock: the same pick whatever it chose", () => {
    for (const level of LEVELS) {
      const pickAfter = (zone: Zone) => {
        const state = submit(fresh(), "p1", { type: "kick", zone });
        const view = { ...core.view(state, "p2"), elapsed: 239 };
        return createSpotBot().pick(view, makeRng(4), level);
      };
      expect(pickAfter("L")).toEqual(pickAfter("R"));
      expect(pickAfter("C")).toEqual(pickAfter("R"));
    }
  });

  it("counts the rival's zones in the kicker's frame, with the newest four counting double", () => {
    // the bot (seat 2) keeps in even kicks, so the rival (seat 1) kicks them
    const history = [0, 1, 2, 3, 4, 5].map((n) => record(n, n % 2 === 0 ? "p1" : "p2", "L", "L"));
    const keeping = { ...core.view(withHistory(history, 6), "p2") };
    expect(rivalCounts(keeping, false)).toEqual({ L: 3, C: 0, R: 0 });
    expect(rivalCounts(keeping, true)).toEqual({ L: 6, C: 0, R: 0 });
    const kicking = { ...core.view(withHistory(history, 7), "p2") };
    expect(kicking.role).toBe("kicker");
    // the rival dived L in its own frame, which is R in the kicker's frame
    expect(rivalCounts(kicking, false)).toEqual({ L: 0, C: 0, R: 3 });
    expect(RECENT).toBe(4);
    expect(STREAK).toBe(3);
  });

  it("repeats its last zone about half the time at easy (30% plus a random third)", () => {
    const history = [record(0, "p1", "L", "L"), record(1, "p2", "R", "C")];
    const kicking = choices(withHistory(history, 3), 1, 300);
    expect(share(kicking, "R")).toBeGreaterThan(0.4);
    expect(share(kicking, "R")).toBeLessThan(0.66);
  });

  it("as keeper at medium and hard dives where the rival kicks most", () => {
    // the rival (seat 1) kicked to its left (L) every time: diving R covers it
    const history = [0, 2, 4, 6].map((n) => record(n, "p1", "L", "C"));
    const state = withHistory(history, 8);
    for (const level of [2, 3] as const) {
      const dives = choices(state, level);
      expect(dives.every((a) => a.type === "dive")).toBe(true);
      expect(share(dives, "R")).toBeGreaterThan(0.5);
    }
  });

  it("as kicker at medium and hard picks the zone the rival dived to least", () => {
    // the bot (seat 2) kicked on odd kicks; the rival dived L or R (kicker frame R or L), never C
    const history = [
      record(1, "p2", "L", "L"),
      record(3, "p2", "R", "R"),
      record(5, "p2", "L", "L"),
      record(7, "p2", "R", "R"),
    ];
    const state = withHistory(history, 9);
    for (const level of [2, 3] as const) {
      const kicks = choices(state, level);
      expect(kicks.every((a) => a.type === "kick")).toBe(true);
      expect(share(kicks, "C")).toBeGreaterThan(0.5);
    }
  });

  it("avoids a zone it has used three times in a row at hard", () => {
    const history = [
      record(1, "p2", "C", "L"),
      record(3, "p2", "C", "L"),
      record(5, "p2", "C", "L"),
    ];
    const state = withHistory(history, 7);
    const kicks = choices(state, 3);
    expect(share(kicks, "C")).toBe(0);
    const medium = choices(state, 2);
    expect(share(medium, "C")).toBeGreaterThan(0);
  });

  it("starts a fresh think timer for a replay and after reset", () => {
    const bot = createSpotBot();
    const rng = makeRng(3);
    const open = core.view(fresh(), "p2");
    expect(bot.pick({ ...open, elapsed: 0 }, rng, 1)).toBeNull();
    expect(bot.pick({ ...open, elapsed: 240 }, rng, 1)).not.toBeNull();
    const replay = { ...open, replay: true, elapsed: 0 };
    expect(bot.pick(replay, rng, 1)).toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...open, elapsed: 0 }, rng, 1)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    const state = withHistory([record(0, "p1", "L", "R")], 2);
    for (const level of LEVELS) {
      expect(choices(state, level, 30)).toEqual(choices(state, level, 30));
    }
  });
});
