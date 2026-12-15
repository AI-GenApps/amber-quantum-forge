import { describe, expect, it } from "vitest";
import { createFishBot, REACTION, readableRows } from "./bot";
import { fresh, makeRng, rowAt, steerTo, wait, withFish, withRows } from "./helpers.testkit";
import { core, type FishState, type FishView } from "./index";
import { PLAN_LEVELS, planRow } from "./plan";
import { touchesRow } from "./rules";

const LEVELS = [1, 2, 3] as const;

/** Seat 2's bot alone in the water; seat 1 cannot be caught, so the swim lasts until the bot dies. */
const drive = (state: FishState, level: 1 | 2 | 3, seed: number) => {
  const bot = createFishBot();
  const rng = makeRng(seed);
  let next = withFish(state, "p1", { gap: 1e9 });
  const actions: { tick: number; x: number }[] = [];
  while (next.result === null && next.tick < 3000) {
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(next, "p2", action)).toBe(true);
      actions.push({ tick: next.tick, x: action.x });
      next = steerTo(next, "p2", action.x);
    }
    next = wait(next, 1);
  }
  return { state: next, actions };
};

const view = (state: FishState, patch: Partial<FishView> = {}): FishView => ({
  ...core.view(state, "p2"),
  ...patch,
});

describe("54 fish dash: bot", () => {
  it("is on the core, idle with no coral in sight and idle once out", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createFishBot().pick(view(withRows([])), makeRng(1), level)).toBeNull();
      expect(createFishBot().pick(view(fresh(), { alive: false }), makeRng(1), level)).toBeNull();
      expect(createFishBot().pick(view(fresh(), { result: "p1" }), makeRng(1), level)).toBeNull();
    }
  });

  it("reads further, reacts faster and errs less at higher levels", () => {
    expect(PLAN_LEVELS[1].readable).toBeLessThan(PLAN_LEVELS[2].readable);
    expect(PLAN_LEVELS[2].readable).toBeLessThan(PLAN_LEVELS[3].readable);
    expect(REACTION[1].meanTicks).toBeGreaterThan(REACTION[2].meanTicks);
    expect(REACTION[2].meanTicks).toBeGreaterThan(REACTION[3].meanTicks);
    expect(PLAN_LEVELS[1].noise).toBeGreaterThan(PLAN_LEVELS[3].noise);
    expect(PLAN_LEVELS[1].hit).toBeGreaterThan(PLAN_LEVELS[2].hit);
    expect(PLAN_LEVELS[2].hit).toBeGreaterThan(PLAN_LEVELS[3].hit);
    for (const level of LEVELS) {
      const rows = readableRows(core.view(fresh(), "p1"), level);
      expect(rows).toHaveLength(PLAN_LEVELS[level].readable);
    }
  });

  it.each(LEVELS)("level %s only submits steers the rules accept", (level) => {
    let steered = 0;
    for (let seed = 1; seed <= 6; seed += 1)
      steered += drive(fresh(seed), level, seed).actions.length;
    expect(steered).toBeGreaterThan(0);
  });

  it("never acts before its reaction time (the 8-step floor) after a row becomes readable", () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 8; seed += 1) {
        const first = drive(fresh(seed), level, seed).actions.find((a) => a.x !== 50);
        expect(first).toBeDefined();
        expect(first?.tick ?? 0).toBeGreaterThanOrEqual(8);
      }
    }
    const easy = drive(fresh(2), 1, 2).actions.find((a) => a.x !== 50);
    expect(easy?.tick ?? 0).toBeGreaterThanOrEqual(REACTION[1].meanTicks - REACTION[1].spreadTicks);
  });

  it("drifts toward the middle while the next row has no plan, at the easy level only", () => {
    const state = steerTo(fresh(), "p2", 15);
    expect(createFishBot().pick(view(state), makeRng(1), 1)).toEqual({ type: "steer", x: 50 });
    expect(createFishBot().pick(view(state), makeRng(1), 2)).toBeNull();
    expect(createFishBot().pick(view(state), makeRng(1), 3)).toBeNull();
  });

  it("forgets its plans when a new round starts without a reset", () => {
    const bot = createFishBot();
    const rng = makeRng(3);
    let state = fresh(3);
    for (let i = 0; i < 90; i += 1) {
      const action = bot.pick(core.view(state, "p2"), rng, 3);
      if (action) state = steerTo(state, "p2", action.x);
      state = wait(state, 1);
    }
    expect(state.fish.p2.target).not.toBe(50);
    const again = fresh(3);
    expect(bot.pick(core.view(again, "p2"), rng, 3)).toBeNull();
  });

  it("is deterministic for a seed", () => {
    expect(drive(fresh(4), 3, 9)).toEqual(drive(fresh(4), 3, 9));
  });
});

describe("54 fish dash: planning", () => {
  const tally = (level: 1 | 2 | 3, seed: number) => {
    const rng = makeRng(seed);
    const rows = fresh(seed).rows.slice(0, 120);
    const views = rows.map((row) => ({
      id: row.id,
      ahead: row.y,
      blocks: row.blocks,
      free: row.free,
    }));
    let hits = 0;
    let anchor = 50;
    rows.forEach((row, i) => {
      const x = planRow(views.slice(i, i + PLAN_LEVELS[level].readable), 0, anchor, level, rng);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      if (touchesRow(row, x, row.y)) hits += 1;
      anchor = x;
    });
    return hits / views.length;
  };

  it("aims at coral about as often as the level says, and rarely at hard", () => {
    const rate = (level: 1 | 2 | 3) =>
      [1, 2, 3, 4, 5, 6, 7, 8].reduce((sum, seed) => sum + tally(level, seed), 0) / 8;
    const [easy, medium, hard] = [rate(1), rate(2), rate(3)];
    expect(easy).toBeGreaterThan(0.05);
    expect(easy).toBeLessThan(0.22);
    expect(medium).toBeLessThan(0.1);
    expect(hard).toBeLessThan(0.04);
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThanOrEqual(hard);
  });

  it("aims for a gap the fish fits through when it does not err", () => {
    const row = rowAt(0, 50, [
      [10, 30],
      [60, 80],
    ]);
    const views = [{ id: 0, ahead: 50, blocks: row.blocks, free: row.free }];
    for (const level of LEVELS) {
      let clean = 0;
      for (let seed = 1; seed <= 60; seed += 1) {
        const x = planRow(views, 0, 50, level, makeRng(seed));
        if (!touchesRow(row, x, 50)) clean += 1;
      }
      expect(clean).toBeGreaterThan(40);
    }
  });

  it("leans toward the next row's open water and, at hard, to the gap leading to the widest", () => {
    const here = rowAt(0, 50, [[40, 52]]);
    const next = rowAt(1, 100, [[20, 60]]);
    const views = [
      { id: 0, ahead: 50, blocks: here.blocks, free: here.free },
      { id: 1, ahead: 100, blocks: next.blocks, free: next.free },
    ];
    for (const [level, spread] of [
      [2, 3],
      [3, 1],
    ] as const) {
      const xs = Array.from({ length: 30 }, (_, i) => planRow(views, 0, 50, level, makeRng(i + 1)));
      const near = xs.filter((x) => Math.abs(x - 80) <= spread + 1e-9);
      expect(near.length).toBeGreaterThanOrEqual(26);
    }
  });

  it("makes a hard solo swim with few coral hits and an easy one with more", () => {
    const hits = (level: 1 | 2 | 3) => {
      let total = 0;
      let rows = 0;
      for (let seed = 1; seed <= 10; seed += 1) {
        const { state } = drive(fresh(seed), level, seed);
        total += state.fish.p2.hits;
        rows += Math.max(1, state.fish.p2.cursor);
      }
      return total / rows;
    };
    const [easy, medium, hard] = [hits(1), hits(2), hits(3)];
    expect(hard).toBeLessThan(0.05);
    expect(easy).toBeGreaterThan(hard);
    expect(medium).toBeGreaterThanOrEqual(0);
  });
});
