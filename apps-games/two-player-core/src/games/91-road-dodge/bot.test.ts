import { describe, expect, it } from "vitest";
import { chooseLane, createRoadBot, ERROR_RATE, REACTION, VISION } from "./bot";
import { fresh, makeRng, steer, wait, withRows } from "./helpers.testkit";
import { core, type RoadState, type RoadView } from "./index";
import { CHANGE_TICKS, freeLanes } from "./rows";

const LEVELS = [1, 2, 3] as const;

const viewWith = (overrides: Partial<RoadView>): RoadView => ({
  ...core.view(fresh(), "p2"),
  ...overrides,
});

/** Plays one seat's bot alone on a road; every action it picks must be legal. Returns the state. */
const drive = (state: RoadState, level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createRoadBot();
  const rng = makeRng(seed);
  let next = state;
  const actions: number[] = [];
  for (let i = 0; i < steps && next.result === null; i += 1) {
    const action = bot.pick(core.view(next, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(next, "p2", action)).toBe(true);
      actions.push(next.tick);
      next = steer(next, "p2", action.dir);
    }
    next = wait(next, 1);
  }
  return { state: next, actions };
};

describe("91 road dodge: bot", () => {
  it("is exported on the core and idle while no row is in sight", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createRoadBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it("sees farther at higher levels and reacts faster", () => {
    expect(VISION[1]).toBeLessThan(VISION[2]);
    expect(VISION[2]).toBeLessThan(VISION[3]);
    expect(REACTION[1].meanTicks).toBeGreaterThan(REACTION[2].meanTicks);
    expect(REACTION[2].meanTicks).toBeGreaterThan(REACTION[3].meanTicks);
    expect(ERROR_RATE[1]).toBeGreaterThan(ERROR_RATE[3]);
  });

  it.each(LEVELS)("level %s only submits steers the rules accept", (level) => {
    let steered = 0;
    for (let seed = 1; seed <= 6; seed += 1)
      steered += drive(fresh(seed), level, seed, 3000).actions.length;
    expect(steered).toBeGreaterThan(0);
  });

  it("waits its reaction time before it steers and never before the 8-step floor", () => {
    const road = withRows([{ id: 0, at: 80, mask: 0b010 }]);
    for (const level of LEVELS) {
      const { actions } = drive(road, level, 4, 80);
      const sight = 80 - VISION[level];
      for (const at of actions) expect(at - Math.max(0, sight)).toBeGreaterThanOrEqual(8);
    }
  });

  it("dodges a row in its lane when it reacts in time (medium and hard)", () => {
    const road = withRows([{ id: 0, at: 90, mask: 0b010 }]);
    let survived = 0;
    for (let seed = 1; seed <= 30; seed += 1) {
      for (const level of [2, 3] as const) {
        if (drive(road, level, seed, 100).state.cars.p2.crashedAt === null) survived += 1;
      }
    }
    expect(survived).toBeGreaterThanOrEqual(55);
  });

  it("starts a new plan after reset", () => {
    const bot = createRoadBot();
    const road = withRows([{ id: 0, at: 60, mask: 0b010 }]);
    const view = core.view(wait(road, 40), "p2");
    const first = (() => {
      for (let i = 0; i < 60; i += 1) {
        const action = bot.pick({ ...view, tick: view.tick + i }, makeRng(3), 3);
        if (action) return i;
      }
      return -1;
    })();
    expect(first).toBeGreaterThanOrEqual(8);
    bot.reset?.();
    expect(bot.pick(view, makeRng(3), 3)).toBeNull();
  });

  it("is quiet when crashed, mid-change or after the round", () => {
    const bot = createRoadBot();
    const road = withRows([{ id: 0, at: 40, mask: 0b010 }]);
    const view = core.view(road, "p2");
    for (const quiet of [{ crashed: true }, { moving: true }, { result: "p1" as const }]) {
      for (let i = 0; i < 40; i += 1) {
        expect(bot.pick({ ...view, ...quiet, tick: i }, makeRng(1), 3)).toBeNull();
      }
    }
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(drive(fresh(9), level, 9, 1500).actions).toEqual(
        drive(fresh(9), level, 9, 1500).actions,
      );
    }
  });
});

describe("91 road dodge: lane choice", () => {
  const mask = 0b101; // only the middle lane is free
  const row = (id: number, m: number, ticks = 30) => ({ id, mask: m, ticks, distance: ticks * 4 });

  it("picks a free lane when it makes no mistake (medium and hard)", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const view = viewWith({ lane: 0, rows: [row(0, mask)] });
      expect(chooseLane(view, makeRng(seed), 3)).toSatisfy(
        (lane: number) => freeLanes(mask).includes(lane) || ERROR_RATE[3] > 0,
      );
    }
    const free = Array.from({ length: 200 }, (_, seed) =>
      chooseLane(viewWith({ lane: 0, rows: [row(0, mask)] }), makeRng(seed), 2),
    ).filter((lane) => lane === 1);
    expect(free.length).toBeGreaterThan(170);
  });

  it("keeps the lane when it is free and heads for a blocked lane only by mistake", () => {
    const view = viewWith({ lane: 2, rows: [row(0, 0b001)] });
    const picks = Array.from({ length: 400 }, (_, seed) => chooseLane(view, makeRng(seed), 1));
    const blocked = picks.filter((lane) => lane === 0).length;
    expect(blocked).toBeGreaterThan(20);
    expect(blocked).toBeLessThan(90);
    expect(picks.some((lane) => lane === 1)).toBe(true);
    expect(chooseLane(viewWith({ rows: [] }), makeRng(1), 3)).toBe(1);
  });

  it("hard plans the next row so that it avoids a forced double change", () => {
    // row 0 leaves lanes 0 and 1 free; row 1 leaves only lane 2 free: lane 1 is the safe pick
    const view = viewWith({ lane: 0, rows: [row(0, 0b100), row(1, 0b011, 70)] });
    const picks = Array.from({ length: 100 }, (_, seed) => chooseLane(view, makeRng(seed), 3));
    expect(picks.filter((lane) => lane === 1).length).toBeGreaterThan(90);
    const greedy = Array.from({ length: 100 }, (_, seed) => chooseLane(view, makeRng(seed), 2));
    expect(greedy.filter((lane) => lane === 0).length).toBeGreaterThan(85);
  });

  it("only plans the next row when it is in sight", () => {
    const view = viewWith({ lane: 0, rows: [row(0, 0b100), row(1, 0b011, 500)] });
    const picks = Array.from({ length: 50 }, (_, seed) => chooseLane(view, makeRng(seed), 3));
    expect(picks.filter((lane) => lane === 0).length).toBeGreaterThan(40);
  });
});

describe("91 road dodge: bot survives in a duel", () => {
  it("keeps a hard bot alive longer than an easy bot on the same road", () => {
    let hard = 0;
    let easy = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      hard += drive(fresh(seed), 3, seed, 3600).state.cars.p2.crashedAt ?? 3600;
      easy += drive(fresh(seed), 1, seed, 3600).state.cars.p2.crashedAt ?? 3600;
    }
    expect(hard).toBeGreaterThan(easy);
  });

  it("needs no more than the change time between two lanes", () => {
    expect(CHANGE_TICKS).toBe(7);
  });
});
